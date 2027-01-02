// Money, messages and ebook sales for a chosen period. The server adds up the numbers.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { rupees } from '../messages';
import { colors, fonts } from '../theme';
import { Chips, ErrorNote, Header, Loading, T } from '../ui';
import { columnLabel, plural } from './format';

const RANGES = [['7d', '7 days'], ['30d', '30 days'], ['90d', '3 months'], ['12m', '12 months']];
// The same colour for the same thing as on the website (checked for colour-blind readers).
const MONEY = [{ key: 'quotation_revenue', name: 'Quotations', color: '#2e8b45' }, { key: 'ebook_revenue', name: 'Ebooks', color: '#3b6fc4' }];
const MESSAGES = [{ key: 'farmer_messages', name: 'From farmers', color: '#bf7a10' }, { key: 'replies', name: 'Your replies', color: '#7d5bbe' }];
const RESULTS = [['success', 'Paid', '#2e8b45'], ['pending', 'Not finished', '#bf7a10'], ['failed', 'Failed', colors.danger]];
const PLOT = 140;
const number = (n) => Number(n || 0).toLocaleString('en-IN');

function Tile({ label, value, before, children }) {
  return (
    <View style={s.tile}>
      <T kind="small">{label}</T>
      <Text style={s.value} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
      {before === undefined ? null : <T kind="small">Before: {before}</T>}
      {children}
    </View>
  );
}

function Bar({ share, color }) {
  return <View style={s.track}><View style={{ width: `${share * 100}%`, height: '100%', borderRadius: 4, backgroundColor: color }} /></View>;
}

/** Stacked columns. Tapping one shows its own numbers in place of the totals. */
function Chart({ title, series, columns, unit, format, empty }) {
  const [picked, setPicked] = useState(null);
  const sum = (c) => series.reduce((n, x) => n + c[x.key], 0);
  const max = Math.max(...columns.map(sum));
  if (!max) return <View style={s.card}><T kind="heading">{title}</T><T style={s.soft}>{empty}</T></View>;
  const column = columns[picked];
  const value = (key) => (column ? column[key] : columns.reduce((n, c) => n + c[key], 0));
  return (
    <View style={s.card}>
      <T kind="heading">{title}</T>
      <T kind="small">{column ? columnLabel(column, unit) : `Whole period. Tap a column to see one ${unit}.`}</T>
      {series.map((x) => (
        <View key={x.key} style={s.line}>
          <View style={[s.swatch, { backgroundColor: x.color }]} />
          <T style={s.grow}>{x.name}</T>
          <T kind="heading">{format(value(x.key))}</T>
        </View>
      ))}
      <View>
        <T kind="small" style={s.max}>{format(max)}</T>
        <View style={s.plot}>
          {columns.map((c, i) => (
            <Pressable
              key={c.from}
              accessibilityRole="button"
              accessibilityState={{ selected: picked === i }}
              accessibilityLabel={`${columnLabel(c, unit)}: ${series.map((x) => `${x.name} ${format(c[x.key])}`).join(', ')}`}
              onPress={() => setPicked(picked === i ? null : i)}
              style={[s.column, picked === i && s.columnOn]}
            >
              {[...series].reverse().filter((x) => c[x.key] > 0).map((x, j) => (
                <View key={x.key} style={[s.piece, j === 0 ? s.pieceTop : s.pieceUnder, { backgroundColor: x.color, height: Math.max(3, (c[x.key] / max) * (PLOT - 4)) }]} />
              ))}
            </Pressable>
          ))}
        </View>
        <View style={s.ends}>
          <T kind="small">{columnLabel(columns[0], unit).split(' to ')[0]}</T>
          <T kind="small">{unit === 'month' ? columnLabel(columns.at(-1), unit) : 'Today'}</T>
        </View>
      </View>
    </View>
  );
}

function Results({ payments }) {
  const all = RESULTS.reduce((n, [key]) => n + payments[key].count, 0);
  return (
    <View style={s.card}>
      <T kind="heading">Payment results</T>
      {!all ? <T style={s.soft}>No payments in this period.</T> : RESULTS.map(([key, label, color]) => (
        <View key={key} style={s.item}>
          <View style={s.line}><T style={s.grow}>{label}</T><T kind="heading">{number(payments[key].count)}</T></View>
          <Bar share={payments[key].count / all} color={color} />
          <T kind="small">{rupees(payments[key].amount)}</T>
        </View>
      ))}
    </View>
  );
}

function Books({ books }) {
  const most = Math.max(1, ...books.map((b) => b.copies));
  return (
    <View style={s.card}>
      <T kind="heading">Best selling ebooks</T>
      {!books.length ? <T style={s.soft}>No ebooks are on sale yet.</T> : books.map((b) => (
        <View key={b.id} style={s.item}>
          <View style={s.line}><T style={s.grow}>{b.crop}</T><T kind="heading">{plural(b.copies, 'copy', 'copies')}</T></View>
          <Bar share={b.copies / most} color={MONEY[1].color} />
          <T kind="small">{b.title} · {rupees(b.revenue)}</T>
        </View>
      ))}
    </View>
  );
}

/** `onSeeBuyers` is missing when this admin may not see payments. */
export default function Analytics({ right, onSeeBuyers }) {
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const { analytics } = await api.get(`/admin/analytics?range=${range}`);
      if (mine !== latest.current) return;
      analytics.columns.forEach((c) => { c.quotation_revenue = c.revenue - c.ebook_revenue; });
      setData(analytics);
      setError('');
    } catch (err) {
      if (mine === latest.current && err.status !== 401) setError(err.message);
    }
  }, [range]);
  useEffect(() => { load(); }, [load]);

  const ready = data?.range === range;
  const now = data?.totals;
  const before = data?.previous;
  const waiting = data?.ebooks.not_downloaded;
  return (
    <View style={s.fill}>
      <Header title="Analytics" right={right} />
      <View style={s.tools}><Chips options={RANGES} value={range} onChange={setRange} /></View>
      <ScrollView
        contentContainerStyle={s.page}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <ErrorNote message={error} onRetry={load} />
        {!ready && !error ? <Loading label="Loading your numbers…" /> : null}
        {ready ? (
          <>
            <T kind="small">“Before” is the same number of days just before this period.</T>
            <View style={s.tiles}>
              <Tile label="Money received" value={rupees(now.revenue)} before={rupees(before.revenue)} />
              <Tile label="Payments completed" value={number(now.paid)} before={number(before.paid)} />
              <Tile label="Farmers who messaged" value={number(now.active_farmers)} before={number(before.active_farmers)} />
              <Tile label="New farmers" value={number(now.new_farmers)} before={number(before.new_farmers)} />
            </View>
            <Chart key={`money-${range}`} title="Money received" series={MONEY} columns={data.columns} unit={data.unit} format={rupees} empty="No money received in this period." />
            <Results payments={data.payments} />
            <Chart key={`messages-${range}`} title="Messages" series={MESSAGES} columns={data.columns} unit={data.unit} format={number} empty="No messages in this period." />
            <T kind="title" style={s.sectionTitle}>Ebooks</T>
            <View style={s.tiles}>
              <Tile label="Copies sold" value={number(now.ebook_copies)} before={number(before.ebook_copies)} />
              <Tile label="Ebook income" value={rupees(now.ebook_revenue)} before={rupees(before.ebook_revenue)} />
              <Tile label="Bought, not downloaded" value={number(waiting)}>
                {waiting && onSeeBuyers ? <Pressable accessibilityRole="button" hitSlop={12} onPress={onSeeBuyers}><Text style={s.link}>See who</Text></Pressable> : null}
              </Tile>
            </View>
            <Books books={data.ebooks.books} />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1 },
  soft: { color: colors.soft },
  tools: { padding: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  page: { padding: 14, gap: 14, paddingBottom: 32 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', gap: 2, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  value: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32, color: colors.ink },
  link: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 24, color: colors.green, textDecorationLine: 'underline' },
  sectionTitle: { fontSize: 24, lineHeight: 30, marginTop: 8 },
  card: { gap: 10, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  item: { gap: 5 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.mist, overflow: 'hidden' },
  max: { borderBottomWidth: 1, borderBottomColor: colors.mist },
  plot: { flexDirection: 'row', height: PLOT, borderBottomWidth: 1, borderBottomColor: colors.line },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  columnOn: { backgroundColor: colors.pale },
  piece: { width: '76%', maxWidth: 24 },
  pieceTop: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  pieceUnder: { marginTop: 2 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
