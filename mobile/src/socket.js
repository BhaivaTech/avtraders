// Live updates. The socket uses the same login cookie as the requests.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { apiUrl } from '../app-settings';

const socket = io(apiUrl, {
  path: '/socket.io',
  withCredentials: true,
  transports: ['websocket', 'polling'],
  tryAllTransports: true,
  autoConnect: false,
});

/** Keeps the socket open while the person is logged in and the app is on screen. */
export function useLiveConnection(loggedIn) {
  useEffect(() => {
    if (!loggedIn) return undefined;
    socket.connect();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') socket.connect();
      else if (state === 'background') socket.disconnect();
    });
    return () => { sub.remove(); socket.disconnect(); };
  }, [loggedIn]);
}

/** Runs `handler(eventName, payload)` for chat events and after every reconnect. */
export function useChatEvents(handler) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    const names = ['connect', 'chat:new_message', 'chat:status', 'chat:delete', 'chat:cleared', 'chat:deleted', 'quotes:changed'];
    const listeners = names.map((name) => {
      const fn = (payload) => latest.current(name, payload || {});
      socket.on(name, fn);
      return () => socket.off(name, fn);
    });
    return () => listeners.forEach((off) => off());
  }, []);
}
