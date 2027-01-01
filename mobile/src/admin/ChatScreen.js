import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api';
import ChatThread from '../ChatThread';
import { colors } from '../theme';
import { ErrorNote, Header, IconButton, Loading, T } from '../ui';

const DETAILS = [
  ['full_name', 'Name'], ['mobile', 'Mobile'], ['whatsapp', 'WhatsApp'], ['village', 'Village'], ['taluk', 'Taluk'],
  ['district', 'District'], ['pincode', 'Pincode'], ['land_size', 'Land size'], ['crops_text', 'Crops'],
];

function FarmerDetails({ mobile, onClose }) {
  const { bottom } = useSafeAreaInsets();
  const [profile, setProfile] = useState(undefined);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setProfile((await api.get(`/farmers/profile/admin?mobile=${mobile}`)).profile); } catch (err) { setError(err.message); }
  }, [mobile]);
  useEffect(() => { load(); }, [load]);
  const rows = DETAILS.filter(([key]) => profile?.[key]);
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={s.fill}>
        <Header title="Farmer details" onBack={onClose} />
        <ScrollView contentContainerStyle={[s.details, { paddingBottom: bottom + 24 }]}>
          <ErrorNote message={error} onRetry={load} />
          {profile === undefined && !error ? <Loading /> : null}
          {profile !== undefined && !rows.length ? <T style={{ color: colors.soft }}>This farmer has not filled in their details yet.</T> : null}
          {rows.map(([key, label]) => <View key={key}><T kind="small">{label}</T><T kind="heading" selectable>{String(profile[key])}</T></View>)}
        </ScrollView>
      </View>
    </Modal>
  );
}

export default function ChatScreen({ chat, onBack }) {
  const [farmer, setFarmer] = useState(chat);
  const [error, setError] = useState('');
  const [details, setDetails] = useState(false);
  const readUpTo = useRef(0);

  // Opened from a notification: only the chat id is known, so look up who it is.
  const find = useCallback(async () => {
    setError('');
    try {
      const { chat: found } = await api.get(`/app/chat/${chat.id}`);
      setFarmer(found);
    } catch (err) {
      setError(err.message);
    }
  }, [chat.id]);
  useEffect(() => { if (!chat.mobile) find(); }, [chat.mobile, find]);

  const onLoaded = useCallback((rows) => {
    const newest = rows.filter((m) => m.sender_role === 'farmer').at(-1)?.id || 0;
    if (newest <= readUpTo.current) return;
    readUpTo.current = newest;
    api.post('/chat/status', { chat_id: chat.id, status: 'READ' }).catch(() => { readUpTo.current = 0; });
  }, [chat.id]);

  const { mobile, name } = farmer;
  return (
    <View style={s.fill}>
      <Header
        title={name || mobile || 'Chat'}
        subtitle={mobile ? 'Tap here for farmer details' : ''}
        onBack={onBack}
        onTitlePress={mobile ? () => setDetails(true) : undefined}
        right={mobile ? <IconButton name="phone" label="Call farmer" color={colors.white} onPress={() => Linking.openURL(`tel:+91${mobile}`)} /> : null}
      />
      {mobile ? (
        <ChatThread role="admin" mobile={mobile} chatId={chat.id} onLoaded={onLoaded} emptyTitle="No messages" emptyText="Messages in this chat were deleted." bottomInset />
      ) : error ? <View style={s.details}><ErrorNote message={error} onRetry={find} /></View> : <Loading label="Opening chat…" />}
      {details ? <FarmerDetails mobile={mobile} onClose={() => setDetails(false)} /> : null}
    </View>
  );
}

const s = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.paper }, details: { padding: 20, gap: 18 } });
