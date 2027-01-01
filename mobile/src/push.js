// Phone notifications for new chat messages (Firebase). Does nothing until
// google-services.json is added to this folder and the app is built again.
import { useEffect } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { api } from './api';

const KEY = 'pushToken';
const enabled = Platform.OS === 'android' && !!Constants.expoConfig?.extra?.notifications;

if (enabled) {
  // While the app is open the chat updates itself, so no banner is needed.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function registerForPush() {
  if (!enabled) return;
  try {
    await Notifications.setNotificationChannelAsync('messages', { name: 'Chat messages', importance: Notifications.AndroidImportance.HIGH });
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return;
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    await api.post('/app/device', { token });
    await AsyncStorage.setItem(KEY, token);
  } catch (err) {
    console.warn('Notifications are not available:', err.message);
  }
}

/** Call before logging out, while the session still works. */
export async function unregisterFromPush() {
  const token = await AsyncStorage.getItem(KEY);
  if (!token) return;
  await api.post('/app/device/remove', { token }, { loginStep: true });
  await AsyncStorage.removeItem(KEY);
}

const chatIdOf = (response) => {
  const { content, trigger } = response?.notification?.request || {};
  return Number(content?.data?.chat_id || trigger?.remoteMessage?.data?.chat_id) || null;
};

/** Calls `open(chatId)` when a notification is tapped, also if that tap started the app. */
export function useNotificationTap(open) {
  useEffect(() => {
    if (!enabled) return undefined;
    const handle = (response) => {
      const chatId = chatIdOf(response);
      if (!chatId) return;
      Notifications.clearLastNotificationResponse();
      open(chatId);
    };
    const first = Notifications.getLastNotificationResponse();
    if (first) handle(first);
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, [open]);
}
