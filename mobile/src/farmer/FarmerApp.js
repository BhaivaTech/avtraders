import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setSessionExpiredHandler } from '../api';
import { deleteAllEbooks } from '../ebookFiles';
import { registerForPush, unregisterFromPush, useNotificationTap } from '../push';
import { useChatEvents, useLiveConnection } from '../socket';
import { siteUrl } from '../../app-settings';
import { colors } from '../theme';
import { Header, Loading, TabBar, useBackButton } from '../ui';
import ChatThread from '../ChatThread';
import Login from './Login';
import ProfileForm from './ProfileForm';
import Home from './Home';
import Ebooks from './Ebooks';
import Account from './Account';

const FARMER = 'farmer';
const seenKey = (chatId) => `seen:${chatId}`;

export default function FarmerApp() {
  const [farmer, setFarmer] = useState(undefined); // undefined = still checking, null = logged out
  const [askProfile, setAskProfile] = useState(false);
  const [expired, setExpired] = useState(false);
  const [tab, setTab] = useState('home');
  const [chatId, setChatId] = useState(null);
  const [newMessage, setNewMessage] = useState(false);

  const remember = useCallback(async (user) => {
    setFarmer(user);
    if (user) await AsyncStorage.setItem(FARMER, JSON.stringify(user));
    else await AsyncStorage.removeItem(FARMER);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => { setExpired(true); remember(null); });
    (async () => {
      const saved = JSON.parse(await AsyncStorage.getItem(FARMER).catch(() => null) || 'null');
      try {
        const { farmer: user } = await api.get('/auth/me', { timeout: 12000 });
        if (!user && saved) setExpired(true);
        remember(user ? { id: user.id, mobile: user.mobile, name: user.name || '' } : null);
      } catch {
        // No internet: keep the farmer in, so saved ebooks still open.
        setFarmer(saved);
      }
    })();
  }, [remember]);

  const id = farmer?.id;
  const mobile = farmer?.mobile;

  /** Finds the farmer's chat and whether the newest reply has been read. */
  const checkChat = useCallback(async () => {
    if (!mobile) return;
    try {
      const { chat_id } = await api.get(`/quotes/latest-by-mobile/${mobile}`);
      setChatId(chat_id);
      if (!chat_id) return;
      const rows = await api.get(`/chat/thread/${chat_id}?role=farmer`);
      const newest = rows.filter((m) => m.sender_role !== 'farmer').at(-1)?.id || 0;
      const seen = Number(await AsyncStorage.getItem(seenKey(chat_id))) || 0;
      setNewMessage(newest > seen);
    } catch { /* shown by the chat screen itself when it is opened */ }
  }, [mobile]);

  useEffect(() => { if (id) { checkChat(); registerForPush(); } }, [id, checkChat]);
  useLiveConnection(!!id);
  useChatEvents((name, payload) => {
    if (tab !== 'chat' && name === 'chat:new_message' && Number(payload.chat_id) === Number(chatId)) checkChat();
  });
  const openChat = useCallback(() => setTab('chat'), []);
  useNotificationTap(openChat);
  useBackButton(() => {
    if (!farmer || tab === 'home') return false;
    setTab('home');
    return true;
  });

  const onLoaded = useCallback((rows, loadedChat) => {
    const newest = rows.filter((m) => m.sender_role !== 'farmer').at(-1)?.id || 0;
    AsyncStorage.setItem(seenKey(loadedChat), String(newest));
    setNewMessage(false);
  }, []);

  async function finishLogin(user) {
    setExpired(false);
    setTab('home');
    setChatId(null);
    let named = user;
    let missing = false;
    try {
      const { profile } = await api.get('/auth/farmer-profile');
      missing = !profile.village;
      named = { ...user, name: profile.full_name };
    } catch { /* the details can be added later from Account */ }
    setAskProfile(missing);
    await remember({ id: named.id, mobile: named.mobile, name: named.name || '' });
  }

  async function logout() {
    await unregisterFromPush();
    await api.post('/auth/logout', {}, { loginStep: true });
    deleteAllEbooks();
    await AsyncStorage.clear();
    setExpired(false);
    setChatId(null);
    setNewMessage(false);
    setFarmer(null);
  }

  if (farmer === undefined) return <View style={[s.fill, s.middle]}><Loading label="Opening…" /></View>;
  if (!farmer) return <Login expired={expired} onDone={finishLogin} />;

  const setName = (name) => remember({ ...farmer, name });
  if (askProfile) {
    return (
      <View style={s.fill}>
        <Header title="Your details" subtitle="These help the clinic advise you" />
        <ProfileForm mobile={mobile} submitLabel="Save and continue" onSaved={(name) => { setName(name); setAskProfile(false); }} onSkip={() => setAskProfile(false)} />
      </View>
    );
  }

  return (
    <View style={s.fill}>
      <View style={s.fill}>
        {tab === 'home' && <Home farmer={farmer} newMessage={newMessage} onOpen={setTab} />}
        {tab === 'chat' && (
          <>
            <Header title="Crop help" subtitle="Ask the AV Traders clinic" />
            <ChatThread
              role="farmer"
              mobile={mobile}
              chatId={chatId}
              onChatId={setChatId}
              onLoaded={onLoaded}
              onPayQuote={() => Linking.openURL(`${siteUrl}/farmers`)}
              emptyTitle="Ask about your crop"
              emptyText="Write what you see on the plant, and add a clear photo of the leaf, fruit or root."
            />
          </>
        )}
        {tab === 'ebooks' && <Ebooks farmer={farmer} />}
        {tab === 'account' && <Account farmer={farmer} onName={setName} onLogout={logout} />}
      </View>
      <TabBar
        current={tab}
        onChange={setTab}
        tabs={[
          { key: 'home', label: 'Home', icon: 'home' },
          { key: 'chat', label: 'Crop help', icon: 'message-circle', dot: newMessage },
          { key: 'ebooks', label: 'My ebooks', icon: 'book-open' },
          { key: 'account', label: 'Account', icon: 'user' },
        ]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  middle: { justifyContent: 'center' },
});
