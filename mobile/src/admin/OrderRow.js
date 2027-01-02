// One payment or ebook order in a list.
import { StyleSheet, Text, View } from 'react-native';
import { rupees } from '../messages';
import { colors, fonts } from '../theme';
import { IconButton, T, Tag } from '../ui';
import { dateTime } from './format';

export const PAYMENT_TAGS = { success: ['good', 'Paid'], paid: ['good', 'Paid'], pending: ['warn', 'Not finished'], failed: ['bad', 'Failed'] };

export default function OrderRow({ name, mobile, amount, what, at, tag, txn, onCall }) {
  const [tone, label] = tag;
  return (
    <View style={s.row}>
      <View style={s.main}>
        <View style={s.line}>
          <Text style={s.name}>{name || mobile || 'No name'}</Text>
          <Text style={s.amount}>{rupees(amount)}</Text>
        </View>
        <T style={s.what}>{what}</T>
        <T kind="small">{[name && mobile, dateTime(at)].filter(Boolean).join(' · ')}</T>
        <Tag tone={tone}>{label}</Tag>
        {txn ? <T kind="small" selectable>Transaction ID: {txn}</T> : null}
      </View>
      {onCall ? <IconButton name="phone" label={`Call ${name || mobile}`} onPress={onCall} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.line },
  main: { flex: 1, gap: 4, alignItems: 'flex-start' },
  line: { flexDirection: 'row', alignSelf: 'stretch', gap: 12 },
  name: { flex: 1, fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.ink },
  amount: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.ink },
  what: { fontSize: 15, lineHeight: 21 },
});
