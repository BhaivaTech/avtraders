import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import ChatThread from '../ChatThread';
import { colors, fonts } from '../theme';
import { ErrorNote, Header, Icon, IconButton, Loading } from '../ui';
import FarmerDetails from './FarmerDetails';
import SendToFarmer from './SendToFarmer';

const Action = ({ icon, title, onPress }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [s.action, pressed && s.actionPressed]}>
    <Icon name={icon} size={17} color={colors.greenDark} />
    <Text style={s.actionText}>{title}</Text>
  </Pressable>
);

export default function ChatScreen({ chat, canQuote, onBack }) {
  const [farmer, setFarmer] = useState(chat);
  const [error, setError] = useState('');
  const [details, setDetails] = useState(false);
  const [sending, setSending] = useState(null); // "quotation" or "tracking"
  const [sent, setSent] = useState(0);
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
  const actions = (
    <View style={s.actions}>
      {canQuote ? <Action icon="file-text" title="Send quotation" onPress={() => setSending('quotation')} /> : null}
      <Action icon="truck" title="Send tracking" onPress={() => setSending('tracking')} />
    </View>
  );
  return (
    <View style={s.fill}>
      {/* The chat stays mounted under the form, so a half-written message is kept. */}
      <View style={[s.fill, sending && s.hidden]}>
        <Header
          title={name || mobile || 'Chat'}
          subtitle={mobile ? 'Tap here for farmer details' : ''}
          onBack={onBack}
          onTitlePress={mobile ? () => setDetails(true) : undefined}
          right={mobile ? <IconButton name="phone" label="Call farmer" color={colors.white} onPress={() => Linking.openURL(`tel:+91${mobile}`)} /> : null}
        />
        {mobile ? (
          <ChatThread role="admin" mobile={mobile} chatId={chat.id} onLoaded={onLoaded} emptyTitle="No messages" emptyText="Messages in this chat were deleted." actions={actions} version={sent} bottomInset />
        ) : error ? <View style={s.error}><ErrorNote message={error} onRetry={find} /></View> : <Loading label="Opening chat…" />}
      </View>
      {sending ? <SendToFarmer mode={sending} chat={{ id: chat.id, name, mobile }} onBack={() => setSending(null)} onSent={() => { setSending(null); setSent((n) => n + 1); }} /> : null}
      {details ? <FarmerDetails mobile={mobile} onClose={() => setDetails(false)} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  hidden: { display: 'none' },
  error: { padding: 20 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 8, paddingBottom: 8 },
  action: { flex: 1, minHeight: 44, borderRadius: 22, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.mist },
  actionPressed: { backgroundColor: colors.pale },
  actionText: { flexShrink: 1, fontFamily: fonts.strong, fontSize: 14, lineHeight: 20, color: colors.greenDark },
});
