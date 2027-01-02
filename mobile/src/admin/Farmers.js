// Everyone who ever logged in, also when they never wrote or their payment did not go through.
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { Chips, Header, IconButton, SearchBox, T, Tag } from '../ui';
import { ebookTags, plural } from './format';
import FarmerDetails from './FarmerDetails';
import PagedList from './PagedList';

const SHOW = [
  ['all', 'All'], ['pending', 'Payment not finished'], ['failed', 'Payment failed'], ['bought', 'Bought an ebook'],
  ['not_downloaded', 'Not downloaded yet'], ['no_order', 'Only logged in'], ['blocked', 'Blocked'],
];

function FarmerRow({ farmer: f, onOpen }) {
  const name = f.name || 'No name yet';
  const place = [f.village, f.taluk, f.district].filter(Boolean).join(', ');
  return (
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${f.mobile}, see details`} onPress={onOpen} style={({ pressed }) => [s.main, pressed && s.pressed]}>
        <Text style={s.name}>{name}</Text>
        <T kind="small">{[f.mobile, place].filter(Boolean).join(' · ')}</T>
        <View style={s.tags}>
          {f.blocked ? <Tag tone="bad">Blocked</Tag> : null}
          {ebookTags(f).map(([tone, label]) => <Tag key={label} tone={tone}>{label}</Tag>)}
        </View>
      </Pressable>
      <IconButton name="phone" label={`Call ${f.name || f.mobile}`} onPress={() => Linking.openURL(`tel:+91${f.mobile}`)} />
    </View>
  );
}

/** `onChat` receives { id, name, mobile }; leave it out for admins who cannot see chats. */
export default function Farmers({ onChat, right }) {
  const [show, setShow] = useState('all');
  const [typed, setTyped] = useState('');
  const [words, setWords] = useState('');
  const [counts, setCounts] = useState(null);
  const [opened, setOpened] = useState(null);
  const [blocked, setBlocked] = useState({}); // changed here since the list was loaded
  useEffect(() => {
    const t = setTimeout(() => setWords(typed.trim()), 350);
    return () => clearTimeout(t);
  }, [typed]);
  const onData = useCallback((d) => { setCounts(d.counts); if (d.page === 1) setBlocked({}); }, []);
  const current = (f) => ({ ...f, blocked: blocked[f.id] ?? f.blocked });

  return (
    <View style={s.fill}>
      <Header title="Farmers" subtitle="Everyone who logged in" right={right} />
      <View style={s.tools}>
        <SearchBox value={typed} onChange={setTyped} placeholder="Name, mobile or village" label="Search farmers" />
        <Chips options={SHOW.map(([key, label]) => [key, counts ? `${label} (${counts[key]})` : label])} value={show} onChange={setShow} />
      </View>
      <PagedList
        path={`/admin/farmers?show=${show}&q=${encodeURIComponent(words)}`}
        icon="user"
        emptyTitle="No farmers found"
        summary={(d) => plural(d.total, 'farmer', 'farmers')}
        onData={onData}
        renderRow={(f) => <FarmerRow farmer={current(f)} onOpen={() => setOpened(f)} />}
      />
      {opened ? (
        <FarmerDetails
          mobile={opened.mobile}
          farmer={current(opened)}
          onClose={() => setOpened(null)}
          onChat={onChat && opened.chat_id ? () => { setOpened(null); onChat({ id: opened.chat_id, name: opened.name, mobile: opened.mobile }); } : undefined}
          onBlocked={(value) => setBlocked((old) => ({ ...old, [opened.id]: value }))}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  tools: { padding: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 16, borderTopWidth: 1, borderTopColor: colors.line },
  main: { flex: 1, gap: 4, paddingLeft: 16, paddingVertical: 14 },
  pressed: { backgroundColor: colors.mist },
  name: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.ink },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
