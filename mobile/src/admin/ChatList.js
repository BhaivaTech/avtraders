import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { useChatEvents } from '../socket';
import { colors, fonts } from '../theme';
import { Chips, Empty, ErrorNote, Header, Loading, SearchBox } from '../ui';

const PAGE = 30;
const FILTERS = [['', 'All'], ['UNREAD', 'Unread']];
const formatMobile = (m) => `${m.slice(0, 5)} ${m.slice(5)}`;

/** The same list is used to choose a farmer for a quotation, with another `title`. */
export default function ChatList({ title = 'Farmer chats', subtitle, active, onOpen, right }) {
  const [chats, setChats] = useState(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const request = useRef(0);
  const timer = useRef(null);
  const stale = useRef(false);

  /** Loads the first `count` chats, or the next page after them. */
  const load = useCallback(async (after = 0, count = PAGE) => {
    const mine = ++request.current;
    try {
      const params = [`page=${after / PAGE + 1}`, `limit=${after ? PAGE : count}`];
      if (query.trim()) params.push(`search=${encodeURIComponent(query.trim())}`);
      if (status) params.push(`status=${status}`);
      const rows = await api.get(`/chat/all?${params.join('&')}`);
      if (mine !== request.current) return;
      setChats((old) => {
        if (!after) return rows;
        const known = new Set(old.map((c) => c.id));
        return [...old, ...rows.filter((c) => !known.has(c.id))];
      });
      setMore(rows.length === (after ? PAGE : count));
      setError('');
    } catch (err) {
      if (mine === request.current && err.status !== 401) setError(err.message);
    }
  }, [query, status]);

  const shown = useRef(0);
  shown.current = chats?.length || 0;
  // Keeps every page already on screen. The server counts pages, so round up to whole ones.
  const reload = useCallback(() => load(0, Math.max(PAGE, Math.ceil(shown.current / PAGE) * PAGE)), [load]);

  useEffect(() => {
    const t = setTimeout(() => load(), 350);
    return () => clearTimeout(t);
  }, [load]);

  // Many messages can arrive together; refresh once for all of them.
  const refreshSoon = useCallback(() => {
    if (!active) { stale.current = true; return; }
    clearTimeout(timer.current);
    timer.current = setTimeout(reload, 1500);
  }, [active, reload]);
  useChatEvents(refreshSoon);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (active && stale.current) { stale.current = false; reload(); }
  }, [active, reload]);

  function open(c) {
    stale.current = true; // opening marks it read
    onOpen({ id: c.id, name: c.name, mobile: c.mobile });
  }

  return (
    <View style={s.fill}>
      <Header title={title} subtitle={subtitle} right={right} />
      <View style={s.tools}>
        <SearchBox value={query} onChange={setQuery} placeholder="Name or mobile number" label="Search chats" />
        <Chips options={FILTERS} value={status} onChange={setStatus} />
      </View>
      {error ? <View style={s.error}><ErrorNote message={error} onRetry={reload} /></View> : null}
      {!chats && !error ? <Loading label="Loading chats…" /> : (
        <FlatList
          data={chats || []}
          keyExtractor={(c) => String(c.id)}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
          onEndReachedThreshold={0.4}
          onEndReached={async () => {
            if (!more || loadingMore) return;
            setLoadingMore(true);
            await load(chats.length);
            setLoadingMore(false);
          }}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={s.more} color={colors.green} /> : null}
          ListEmptyComponent={error ? null : (
            <Empty icon="message-circle" title={query || status ? 'No chats found' : 'No chats yet'}>
              {query || status ? 'Try another name, number or filter.' : 'Messages from farmers appear here.'}
            </Empty>
          )}
          renderItem={({ item: c }) => {
            const unread = Number(c.unread_count);
            return (
              <Pressable accessibilityRole="button" onPress={() => open(c)} style={({ pressed }) => [s.chat, pressed && s.chatPressed]}>
                <View style={s.avatar}><Text style={s.avatarText}>{(c.name || '#').trim().charAt(0).toUpperCase()}</Text></View>
                <View style={s.fill}>
                  <Text numberOfLines={1} style={[s.name, unread > 0 && s.nameUnread]}>{c.name || formatMobile(c.mobile)}</Text>
                  <Text numberOfLines={1} style={[s.last, unread > 0 && s.lastUnread]}>{c.last_message || 'No message text'}</Text>
                </View>
                {unread > 0 ? <View accessible accessibilityLabel={`${unread} unread`} style={s.badge}><Text style={s.badgeText}>{unread > 99 ? '99+' : unread}</Text></View> : null}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  tools: { padding: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  error: { padding: 14 },
  more: { padding: 18 },
  chat: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  chatPressed: { backgroundColor: colors.mist },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bold, fontSize: 19, color: colors.greenDark },
  name: { fontFamily: fonts.strong, fontSize: 17, lineHeight: 24, color: colors.ink },
  nameUnread: { fontFamily: fonts.bold },
  last: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.soft },
  lastUnread: { fontFamily: fonts.strong, color: colors.ink },
  badge: { minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 8, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
});
