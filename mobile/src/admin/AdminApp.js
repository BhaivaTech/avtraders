import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api, setSessionExpiredHandler } from '../api';
import { registerForPush, unregisterFromPush, useNotificationTap } from '../push';
import { useLiveConnection } from '../socket';
import { colors } from '../theme';
import { Empty, ErrorNote, Header, IconButton, Loading, useBackButton } from '../ui';
import Login from './Login';
import ChatList from './ChatList';
import ChatScreen from './ChatScreen';

export default function AdminApp() {
  const [admin, setAdmin] = useState(undefined); // undefined = still checking, null = logged out
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [chat, setChat] = useState(null); // { id, name, mobile }

  const check = useCallback(async () => {
    setError('');
    try {
      setAdmin(await api.get('/admin/me', { loginStep: true, timeout: 12000 }));
    } catch (err) {
      if (err.status === 401) setAdmin(null);
      else setError(err.message);
    }
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => { setExpired(true); setAdmin(null); });
    check();
  }, [check]);

  const email = admin?.email;
  const canChat = !!admin?.permissions.includes('chats');
  useEffect(() => { if (email && canChat) registerForPush(); }, [email, canChat]);
  useLiveConnection(canChat);
  // A tapped notification waits here until the admin is logged in.
  const openFromNotification = useCallback((id) => setChat({ id }), []);
  useNotificationTap(openFromNotification);
  useBackButton(() => {
    if (!admin || !chat) return false;
    setChat(null);
    return true;
  });

  async function logout() {
    await unregisterFromPush();
    await api.post('/admin/logout', {}, { loginStep: true });
    setChat(null);
    setExpired(false);
    setAdmin(null);
  }

  if (admin === undefined) {
    return <View style={[s.fill, s.middle]}>{error ? <ErrorNote message={error} onRetry={check} /> : <Loading label="Opening…" />}</View>;
  }
  if (!admin) return <Login expired={expired} onDone={() => { setExpired(false); return check(); }} />;
  if (!canChat) {
    return (
      <View style={s.fill}>
        <Header title="AV Admin" subtitle={admin.email} right={<IconButton name="log-out" label="Log out" color={colors.white} onPress={() => logout().catch((e) => setError(e.message))} />} />
        <ErrorNote message={error} />
        <Empty icon="lock" title="No access to chats">Your role cannot read farmer chats. Ask the main admin to change it.</Empty>
      </View>
    );
  }
  return (
    <View style={s.fill}>
      {/* The list stays mounted, so going back keeps its place and search. */}
      <View style={[s.fill, chat && s.hidden]}><ChatList admin={admin} active={!chat} onOpen={setChat} onLogout={logout} /></View>
      {chat ? <ChatScreen key={chat.id} chat={chat} onBack={() => setChat(null)} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  middle: { justifyContent: 'center', padding: 20 },
  hidden: { display: 'none' },
});
