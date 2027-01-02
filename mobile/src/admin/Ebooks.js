// The ebooks on the website, and who bought them.
import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, coverUrl } from '../api';
import { rupees } from '../messages';
import { colors, fonts } from '../theme';
import { Button, Chips, Empty, ErrorNote, Header, Loading, SearchBox, T, Tag } from '../ui';
import { EDITIONS, STATUSES } from './checks';
import { plural } from './format';
import OrderRow, { PAYMENT_TAGS } from './OrderRow';
import PagedList from './PagedList';

const SECTIONS = [['books', 'Ebooks'], ['buyers', 'Buyers']];
const TONES = { published: 'good', coming_soon: 'warn', hidden: 'off' };
const SAVED = {
  published: 'It is on sale on the website now.',
  coming_soon: 'The website shows it as coming soon.',
  hidden: 'Farmers cannot see it on the website.',
};
const BUYERS = [
  ['bought', 'Bought', 'status=paid'],
  ['not_downloaded', 'Not downloaded', 'status=paid&downloaded=no'],
  ['downloaded', 'Downloaded', 'status=paid&downloaded=yes'],
  ['pending', 'Payment not finished', 'status=pending'],
  ['failed', 'Payment failed', 'status=failed'],
];

function Books({ canEdit, saved, onEdit }) {
  const [books, setBooks] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try {
      setBooks((await api.get('/ebooks/admin')).ebooks);
      setError('');
    } catch (err) {
      if (err.status !== 401) setError(err.message);
    }
  }, []);
  useEffect(() => { load(); }, [load, saved]);

  return (
    <ScrollView
      contentContainerStyle={s.page}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
    >
      {saved ? <View accessibilityRole="alert" style={s.saved}><T>{saved.crop} ebook saved. {SAVED[saved.status]}</T></View> : null}
      <ErrorNote message={error} onRetry={load} />
      {canEdit ? <Button plain icon="plus" title="Add ebook" onPress={() => onEdit({})} /> : null}
      {!books && !error ? <Loading label="Loading ebooks…" /> : null}
      {books?.length === 0 ? <Empty icon="book-open" title="No ebooks yet" /> : null}
      {books?.map((b) => (
        <View key={b.id} style={s.book}>
          <View style={s.bookTop}>
            <Image source={{ uri: coverUrl(b.cover) }} style={s.cover} resizeMode="cover" />
            <View style={s.bookText}>
              <Text style={s.crop}>{b.crop}</Text>
              <T kind="heading">{b.title}</T>
              <View style={s.priceRow}>
                <Text style={s.price}>{b.price ? rupees(b.price) : 'No price'}</Text>
                <Tag tone={TONES[b.status]}>{STATUSES.find(([key]) => key === b.status)[1]}</Tag>
              </View>
            </View>
          </View>
          {EDITIONS.map(([key, language, name]) => <T key={key} kind="small" numberOfLines={1}>{language} PDF: {b[name] || 'not uploaded'}</T>)}
          {canEdit ? <Button plain icon="edit-2" title="Edit" label={`Edit ${b.crop} ebook`} onPress={() => onEdit(b)} /> : null}
        </View>
      ))}
    </ScrollView>
  );
}

const downloadTag = (o) => {
  if (o.status !== 'paid') return PAYMENT_TAGS[o.status];
  if (!o.download_count) return ['warn', 'Not downloaded yet'];
  return ['good', o.download_count > 1 ? `Downloaded ${o.download_count} times` : 'Downloaded'];
};

function Buyers({ firstView }) {
  const [view, setView] = useState(firstView || 'bought');
  const [typed, setTyped] = useState('');
  const [words, setWords] = useState('');
  const [counts, setCounts] = useState({});
  useEffect(() => {
    const t = setTimeout(() => setWords(typed.trim()), 350);
    return () => clearTimeout(t);
  }, [typed]);
  const onData = useCallback((d) => setCounts({ bought: d.bought, downloaded: d.downloaded, not_downloaded: d.bought - d.downloaded }), []);
  const options = BUYERS.map(([key, label]) => [key, counts[key] === undefined ? label : `${label} (${counts[key]})`]);
  return (
    <>
      <View style={s.tools}>
        <SearchBox value={typed} onChange={setTyped} placeholder="Name, mobile or transaction ID" label="Search buyers" />
        <Chips options={options} value={view} onChange={setView} />
      </View>
      <PagedList
        path={`/ebooks/admin/buyers?${BUYERS.find(([key]) => key === view)[2]}&q=${encodeURIComponent(words)}`}
        icon="book-open"
        emptyTitle="No buyers found"
        summary={(d) => plural(d.total, 'order', 'orders') + (d.revenue ? ` · ${rupees(d.revenue)} received` : '')}
        onData={onData}
        renderRow={(o) => (
          <OrderRow
            name={o.farmer_name}
            mobile={o.mobile}
            amount={o.amount}
            what={`${o.crop} – ${o.title}`}
            at={o.paid_at || o.created_at}
            tag={downloadTag(o)}
            txn={o.txn_id}
            onCall={() => Linking.openURL(`tel:+91${o.mobile}`)}
          />
        )}
      />
    </>
  );
}

/**
 * start     opens one list of buyers directly, for example "not_downloaded"
 * saved     the ebook that was just saved
 * onEdit    receives the ebook to change, or {} for a new one
 */
export default function Ebooks({ start, canEdit, saved, onEdit, right }) {
  const [section, setSection] = useState(start ? 'buyers' : 'books');
  return (
    <View style={s.fill}>
      <Header title="Ebooks" right={right} />
      <View style={s.sections} accessibilityRole="tablist">
        {SECTIONS.map(([key, label]) => {
          const on = key === section;
          return (
            <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setSection(key)} style={[s.section, on && s.sectionOn]}>
              <Text style={[s.sectionText, on && s.sectionTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {section === 'books' ? <Books canEdit={canEdit} saved={saved} onEdit={onEdit} /> : <Buyers firstView={start} />}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  sections: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.white },
  section: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  sectionOn: { borderBottomColor: colors.green },
  sectionText: { fontFamily: fonts.strong, fontSize: 15, color: colors.soft },
  sectionTextOn: { fontFamily: fonts.bold, color: colors.greenDark },
  tools: { padding: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  page: { padding: 16, gap: 16, paddingBottom: 32 },
  saved: { borderRadius: 12, padding: 14, backgroundColor: colors.pale },
  book: { gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  bookTop: { flexDirection: 'row', gap: 14 },
  bookText: { flex: 1, gap: 3 },
  cover: { width: 72, height: 96, borderRadius: 8, backgroundColor: colors.mist },
  crop: { fontFamily: fonts.bold, fontSize: 14, color: colors.leaf },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 4 },
  price: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
});
