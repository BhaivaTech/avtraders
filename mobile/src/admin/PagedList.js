// A long list from the server, loaded 50 at a time while scrolling.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { api } from '../api';
import { colors } from '../theme';
import { Empty, ErrorNote, Loading, T } from '../ui';

const PAGE = 50;

/** `path` includes the filters. `onData` gets every answer, `summary` turns the newest one into a line of text. */
export default function PagedList({ path, icon, emptyTitle, summary, onData, renderRow }) {
  const [list, setList] = useState(null); // { path, page, rows, total, ... }
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (page = 1) => {
    const mine = ++latest.current;
    try {
      const data = await api.get(`${path}&page=${page}&limit=${PAGE}`);
      if (mine !== latest.current) return;
      onData?.(data);
      setError('');
      setList((old) => {
        if (page === 1) return { ...data, path };
        // New orders push older ones onto the next page, so the same one can come twice.
        const known = new Set(old.rows.map((r) => r.id));
        return { ...data, path, rows: [...old.rows, ...data.rows.filter((r) => !known.has(r.id))] };
      });
    } catch (err) {
      if (mine === latest.current && err.status !== 401) setError(err.message);
    }
  }, [path, onData]);
  useEffect(() => {
    load();
    return () => { latest.current += 1; };
  }, [load]);

  const shown = list?.path === path ? list : null;
  const note = error ? <ErrorNote message={error} onRetry={() => { setError(''); load(); }} /> : null;
  if (!shown) return <View style={s.pad}>{note || <Loading />}</View>;
  return (
    <FlatList
      data={shown.rows}
      keyExtractor={(r) => String(r.id)}
      renderItem={({ item }) => renderRow(item)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.list}
      ListHeaderComponent={<View style={s.head}>{note}{shown.total > 0 ? <T kind="small">{summary(shown)}</T> : null}</View>}
      ListEmptyComponent={<Empty icon={icon} title={emptyTitle} />}
      ListFooterComponent={loadingMore ? <ActivityIndicator style={s.more} color={colors.green} /> : null}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      onEndReachedThreshold={0.4}
      onEndReached={async () => {
        if (loadingMore || shown.page * PAGE >= shown.total) return;
        setLoadingMore(true);
        await load(shown.page + 1);
        setLoadingMore(false);
      }}
    />
  );
}

const s = StyleSheet.create({
  pad: { padding: 14 },
  list: { paddingBottom: 24 },
  head: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  more: { padding: 18 },
});
