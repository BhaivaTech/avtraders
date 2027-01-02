import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, setSessionExpiredHandler } from '../api';
import { deleteDealerDocuments } from '../dealerDocs';
import { registerForPush, unregisterFromPush, useNotificationTap } from '../push';
import { useChatEvents, useLiveConnection } from '../socket';
import { colors } from '../theme';
import { Empty, ErrorNote, Header, IconButton, Loading, TabBar, useBackButton } from '../ui';
import Login from './Login';
import ChatList from './ChatList';
import ChatScreen from './ChatScreen';
import Farmers from './Farmers';
import Payments from './Payments';
import Ebooks from './Ebooks';
import EbookForm from './EbookForm';
import SendToFarmer from './SendToFarmer';
import Dealers from './Dealers';
import Analytics from './Analytics';

// Each tab needs an admin permission (`needs`, or the one with the same name). The server checks it too.
// Quotations are sent from a farmer's chat; only admins who cannot see chats need a tab for them.
const TABS = [
  { key: 'chats', label: 'Chats', icon: 'message-circle' },
  { key: 'quotations', label: 'Quotations', icon: 'file-text', unless: 'chats' },
  { key: 'farmers', label: 'Farmers', icon: 'user', needs: 'users' },
  { key: 'payments', label: 'Payments', icon: 'credit-card' },
  { key: 'ebooks', label: 'Ebooks', icon: 'book-open', needs: 'payments' },
  { key: 'dealers', label: 'Dealers', icon: 'users' },
  { key: 'analytics', label: 'Analytics', icon: 'bar-chart-2' },
];

export default function AdminApp() {
  const { bottom } = useSafeAreaInsets();
  const [admin, setAdmin] = useState(undefined); // undefined = still checking, null = logged out
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [chosen, setChosen] = useState(null); // { tab, buyers }
  const [chat, setChat] = useState(null); // { id, name, mobile }
  const [quoteFor, setQuoteFor] = useState(null); // the same, chosen in the Quotations tab
  const [book, setBook] = useState(null); // the ebook being changed, {} for a new one
  const [savedBook, setSavedBook] = useState(null);
  const [unread, setUnread] = useState(false);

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
    setSessionExpiredHandler(() => { setExpired(true); setAdmin(null); setBook(null); setQuoteFor(null); });
    check();
  }, [check]);

  const email = admin?.email;
  const can = (permission) => !!admin?.permissions.includes(permission);
  const tabs = TABS.filter((t) => can(t.needs || t.key) && !can(t.unless));
  const canChat = tabs[0]?.key === 'chats';
  const tab = tabs.some((t) => t.key === chosen?.tab) ? chosen.tab : tabs[0]?.key;
  useEffect(() => { if (email && canChat) registerForPush(); }, [email, canChat]);
  useLiveConnection(canChat);

  // The dot on the Chats tab, for messages that arrive while another tab is open.
  const checkUnread = useCallback(async () => {
    try { setUnread((await api.get('/admin/stats')).stats.unreadChats > 0); } catch { /* the chat list shows its own errors */ }
  }, []);
  useEffect(() => { if (canChat) checkUnread(); }, [canChat, tab, checkUnread]);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useChatEvents(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(checkUnread, 1500);
  });

  // A tapped notification waits here until the admin is logged in.
  const openFromNotification = useCallback((id) => setChat({ id }), []);
  useNotificationTap(openFromNotification);
  useBackButton(() => {
    if (!admin) return false;
    if (chat) setChat(null);
    else if (tab !== tabs[0]?.key) setChosen(null);
    else return false;
    return true;
  });

  async function logout() {
    await unregisterFromPush();
    await api.post('/admin/logout', {}, { loginStep: true });
    deleteDealerDocuments();
    setChat(null);
    setChosen(null);
    setSavedBook(null);
    setUnread(false);
    setExpired(false);
    setAdmin(null);
  }
  const confirmLogout = () => Alert.alert('Log out?', 'You will need your password and a new code to come back.', [
    { text: 'Stay logged in', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: () => logout().catch((err) => Alert.alert('Could not log out', err.message)) },
  ]);

  if (admin === undefined) {
    return <View style={[s.fill, s.middle]}>{error ? <ErrorNote message={error} onRetry={check} /> : <Loading label="Opening…" />}</View>;
  }
  if (!admin) return <Login expired={expired} onDone={() => { setExpired(false); return check(); }} />;

  const right = <IconButton name="log-out" label="Log out" color={colors.white} onPress={confirmLogout} />;
  if (!tabs.length) {
    return (
      <View style={s.fill}>
        <Header title="AV Admin" subtitle={admin.email} right={right} />
        <Empty icon="lock" title="Nothing to show yet">Your role has no access in this app. Ask the main admin to change it.</Empty>
      </View>
    );
  }
  const openTab = (next) => { setSavedBook(null); setChosen(next); };
  return (
    <View style={s.fill}>
      <View style={[s.fill, (chat || quoteFor || book) && s.hidden, tabs.length === 1 && { paddingBottom: bottom }]}>
        {/* The chat list stays mounted, so coming back keeps its place and search. */}
        {canChat ? <View style={[s.fill, tab !== 'chats' && s.hidden]}><ChatList subtitle={admin.name} active={tab === 'chats' && !chat} onOpen={setChat} right={right} /></View> : null}
        {tab === 'quotations' ? <ChatList title="Quotations" subtitle="Choose a farmer to send one" active={!quoteFor} onOpen={setQuoteFor} right={right} /> : null}
        {tab === 'farmers' ? <Farmers onChat={canChat ? setChat : undefined} right={right} /> : null}
        {tab === 'payments' ? <Payments right={right} /> : null}
        {tab === 'ebooks' ? <Ebooks start={chosen?.buyers} canEdit={can('ebooks')} saved={savedBook} onEdit={setBook} right={right} /> : null}
        {tab === 'dealers' ? <Dealers right={right} /> : null}
        {tab === 'analytics' ? <Analytics right={right} onSeeBuyers={can('payments') ? () => openTab({ tab: 'ebooks', buyers: 'not_downloaded' }) : undefined} /> : null}
        {tabs.length > 1 ? <TabBar current={tab} onChange={(key) => openTab({ tab: key })} tabs={tabs.map((t) => ({ ...t, dot: t.key === 'chats' && tab !== 'chats' && unread }))} /> : null}
      </View>
      {quoteFor ? (
        <SendToFarmer
          mode="quotation"
          chat={quoteFor}
          onBack={() => setQuoteFor(null)}
          onSent={() => { setQuoteFor(null); Alert.alert('Quotation sent', `${quoteFor.name || quoteFor.mobile} can see it in their chat.`); }}
        />
      ) : null}
      {/* Stays mounted under a chat opened from a notification, so an upload goes on. */}
      {book ? (
        <View style={[s.fill, chat && s.hidden]}>
          <EbookForm book={book} active={!chat} onBack={() => setBook(null)} onSaved={(saved) => { setBook(null); setSavedBook(saved); }} />
        </View>
      ) : null}
      {chat ? <ChatScreen key={chat.id} chat={chat} canQuote={can('quotations')} onBack={() => setChat(null)} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  middle: { justifyContent: 'center', padding: 20 },
  hidden: { display: 'none' },
});
