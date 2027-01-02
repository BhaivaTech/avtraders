// Every payment made on the website, for quotations and ebooks.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { Chips, Header } from '../ui';
import { plural } from './format';
import OrderRow, { PAYMENT_TAGS } from './OrderRow';
import PagedList from './PagedList';

const RESULTS = [['all', 'All'], ['success', 'Paid'], ['pending', 'Not finished'], ['failed', 'Failed']];

export default function Payments({ right }) {
  const [result, setResult] = useState('all');
  return (
    <View style={s.fill}>
      <Header title="Payments" right={right} />
      <View style={s.tools}><Chips options={RESULTS} value={result} onChange={setResult} /></View>
      <PagedList
        path={`/admin/payments?status=${result}`}
        icon="credit-card"
        emptyTitle={result === 'all' ? 'No payments yet' : 'No payments here'}
        summary={(d) => plural(d.total, 'payment', 'payments')}
        renderRow={(p) => (
          <OrderRow
            name={p.farmer_name}
            mobile={p.farmer_mobile}
            amount={p.amount}
            what={p.ebook_crop ? `${p.ebook_crop} ebook` : 'Quotation'}
            at={p.created_at}
            tag={PAYMENT_TAGS[p.status] || ['warn', p.status]}
            txn={p.txn_id}
          />
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  tools: { padding: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
});
