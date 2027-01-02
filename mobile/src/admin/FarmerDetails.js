// Everything known about one farmer: their details and, from the Farmers tab, every ebook they tried to buy.
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api';
import { rupees } from '../messages';
import { colors } from '../theme';
import { Button, ErrorNote, Header, Loading, T, Tag } from '../ui';
import { dateTime, orderTag } from './format';

const DETAILS = [
  ['full_name', 'Name'], ['mobile', 'Mobile'], ['whatsapp', 'WhatsApp'], ['village', 'Village'], ['taluk', 'Taluk'],
  ['district', 'District'], ['pincode', 'Pincode'], ['land_size', 'Land size'], ['crops_text', 'Crops'],
];

/**
 * farmer     a row of the Farmers list. Without it only the details are shown.
 * onChat     opens the farmer's chat, when there is one
 * onBlocked  receives true or false after the farmer was blocked or unblocked
 */
export default function FarmerDetails({ mobile, farmer, onClose, onChat, onBlocked }) {
  const { bottom } = useSafeAreaInsets();
  const [found, setFound] = useState(null); // { profile, orders }
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const withOrders = !!farmer;

  const load = useCallback(async () => {
    setError('');
    try {
      const [{ profile }, orders] = await Promise.all([
        api.get(`/farmers/profile/admin?mobile=${mobile}`),
        withOrders ? api.get(`/ebooks/admin/buyers?status=all&q=${mobile}&limit=50`) : null,
      ]);
      setFound({ profile, orders: orders?.rows || [] });
    } catch (err) {
      setError(err.message);
    }
  }, [mobile, withOrders]);
  useEffect(() => { load(); }, [load]);

  async function setBlocked(blocked) {
    setSaving(true);
    try {
      await api.patch(`/admin/farmers/${farmer.id}/block`, { blocked });
      onBlocked(blocked);
    } catch (err) {
      Alert.alert('Nothing was changed', err.message);
    } finally {
      setSaving(false);
    }
  }
  const askToBlock = () => Alert.alert('Block this farmer?', 'They will not be able to log in, write to you or buy ebooks until you unblock them.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Block', style: 'destructive', onPress: () => setBlocked(true) },
  ]);

  const rows = DETAILS.filter(([key]) => found?.profile?.[key]);
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={s.fill}>
        <Header title={farmer?.name || 'Farmer details'} subtitle={farmer ? mobile : ''} onBack={onClose} />
        <ScrollView contentContainerStyle={[s.page, { paddingBottom: bottom + 24 }]}>
          {farmer ? (
            <View style={s.buttons}>
              <Button title="Call" icon="phone" style={s.half} onPress={() => Linking.openURL(`tel:+91${mobile}`)} />
              {onChat ? <Button title="Open chat" icon="message-circle" plain style={s.half} onPress={onChat} /> : null}
            </View>
          ) : null}
          <ErrorNote message={error} onRetry={load} />
          {!found && !error ? <Loading /> : null}
          {found && withOrders ? (
            <View style={s.orders}>
              <T kind="heading">Ebook orders</T>
              {!found.orders.length ? <T style={s.soft}>No order yet.</T> : null}
              {found.orders.map((o) => {
                const [tone, label] = orderTag(o);
                return (
                  <View key={o.id} style={s.order}>
                    <T>{o.crop} – {o.title}</T>
                    <T kind="small">{rupees(o.amount)} · {dateTime(o.paid_at || o.created_at)}</T>
                    <Tag tone={tone}>{label}</Tag>
                  </View>
                );
              })}
            </View>
          ) : null}
          {found && !rows.length ? <T style={s.soft}>This farmer has not filled in their details yet.</T> : null}
          {rows.map(([key, label]) => <View key={key}><T kind="small">{label}</T><T kind="heading" selectable>{String(found.profile[key])}</T></View>)}
          {farmer ? (
            <>
              <View><T kind="small">First login</T><T kind="heading">{dateTime(farmer.joined_at)}</T></View>
              {farmer.blocked
                ? <Button title="Unblock this farmer" busy={saving} onPress={() => setBlocked(false)} />
                : <Button title="Block this farmer" plain busy={saving} onPress={askToBlock} />}
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  page: { padding: 20, gap: 18 },
  buttons: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  soft: { color: colors.soft },
  orders: { gap: 10 },
  order: { gap: 4, alignItems: 'flex-start', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
});
