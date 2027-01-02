// The conversation and message box, used by farmers and by the clinic team.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, fileUrl } from './api';
import { choosePhotos, photoFile } from './photos';
import { useChatEvents } from './socket';
import { colors, fonts } from './theme';
import { Empty, ErrorNote, Icon, IconButton, Loading, T } from './ui';
import { rupees, textParts, timeLabel, toList } from './messages';
import { filePart } from './uploads';
import { VoiceBar, VoiceNote, askForMicrophone } from './Voice';

const MAX_PHOTOS = 5;
const open = (url) => Linking.openURL(url).catch(() => Alert.alert('Could not open', 'No app on this phone can open this file.'));

const FILE_LABELS = { pdf: ['file-text', 'Open PDF'], video: ['play-circle', 'Play video'] };

function Attachment({ bubble, onPhoto }) {
  if (!bubble.file) return null;
  const uri = fileUrl(bubble.file);
  if (bubble.kind === 'image') {
    return (
      <Pressable accessibilityRole="imagebutton" accessibilityLabel="Open photo" onPress={() => onPhoto(uri)}>
        <Image source={{ uri }} style={s.photo} resizeMode="cover" />
      </Pressable>
    );
  }
  if (bubble.kind === 'audio') return <VoiceNote uri={uri} seconds={bubble.seconds} />;
  const [icon, label] = FILE_LABELS[bubble.kind] || ['paperclip', 'Open file'];
  return (
    <Pressable accessibilityRole="button" onPress={() => open(uri)} style={s.file}>
      <Icon name={icon} size={20} color={colors.green} />
      <View style={s.fill}>
        <Text style={s.fileLabel}>{label}</Text>
        {bubble.fileName ? <Text numberOfLines={1} style={s.fileName}>{bubble.fileName}</Text> : null}
      </View>
    </Pressable>
  );
}

function Bubble({ bubble, mine, onPhoto, onPayQuote }) {
  const { quote } = bubble;
  return (
    <View>
      {bubble.day ? <Text style={s.day}>{bubble.day}</Text> : null}
      <View style={[s.bubble, mine ? s.mine : s.theirs]}>
        {quote ? (
          <View style={s.quote}>
            <Text style={s.quoteLabel}>Quotation</Text>
            <Text style={s.quoteAmount}>{rupees(quote.amount)}</Text>
          </View>
        ) : null}
        <Attachment bubble={bubble} onPhoto={onPhoto} />
        {bubble.spray.map(([label, value]) => <Text key={label} style={s.text}><Text style={s.strong}>{label}: </Text>{value}</Text>)}
        {bubble.text ? (
          <Text selectable style={s.text}>
            {textParts(bubble.text).map((p, i) => (p.link
              ? <Text key={i} accessibilityRole="link" style={s.link} onPress={() => open(p.text)}>{p.text}</Text>
              : p.text))}
          </Text>
        ) : null}
        {quote?.state === 'paid' ? <Text style={s.paid}>Paid</Text> : null}
        {quote?.state === 'pending' ? <Text style={s.time}>Payment is being checked</Text> : null}
        {quote?.state === 'unpaid' && mine ? <Text style={s.unpaid}>Not paid yet</Text> : null}
        {quote?.state === 'unpaid' && onPayQuote ? (
          <Pressable accessibilityRole="button" onPress={onPayQuote} style={s.pay}><Text style={s.payText}>Pay on our website</Text></Pressable>
        ) : null}
        <Text style={s.time}>{timeLabel(bubble.at)}</Text>
      </View>
    </View>
  );
}

/**
 * chatId      null when the farmer has not written yet
 * onChatId    receives the id created by the first message
 * onLoaded    receives the rows after every load
 * actions     buttons above the message box
 * version     loads the messages again when it changes
 */
export default function ChatThread({ role, mobile, chatId, onChatId, onLoaded, onPayQuote, emptyTitle, emptyText, actions, version, bottomInset = false }) {
  const { bottom } = useSafeAreaInsets();
  const [rows, setRows] = useState(chatId ? null : []);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState([]);
  const [sending, setSending] = useState(null);
  const [voice, setVoice] = useState(false); // the recording bar is open
  const [photo, setPhoto] = useState(null);
  const current = useRef(chatId);
  current.current = chatId;
  const loaded = useRef(onLoaded);
  loaded.current = onLoaded;

  const load = useCallback(async (id = current.current) => {
    if (!id) return;
    try {
      const data = await api.get(`/chat/thread/${id}?role=${role}`);
      if (current.current && current.current !== id) return;
      setRows(data);
      setError('');
      loaded.current?.(data, id);
    } catch (err) {
      if (err.status !== 401) setError(err.message);
    }
  }, [role]);

  // A sent message is answered twice (the reply and the live event): load once for both.
  const timer = useRef(null);
  const loadSoon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => load(), 250);
  }, [load]);
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => { load(chatId); }, [chatId, load, version]);
  useChatEvents((name, payload) => {
    if (name === 'chat:status') return; // changes nothing on this screen
    if (name === 'connect' || (chatId && Number(payload.chat_id) === Number(chatId))) loadSoon();
  });

  const items = useMemo(() => toList(rows || []), [rows]);

  async function addPhotos(fromCamera) {
    const chosen = await choosePhotos(fromCamera, { limit: MAX_PHOTOS - photos.length });
    if (chosen.length) setPhotos((old) => [...old, ...chosen].slice(0, MAX_PHOTOS));
  }

  /** Sends one message and returns its chat id. */
  async function post(fields, file, onProgress) {
    const form = new FormData();
    Object.entries({ mobile, sender_role: role, ...fields }).forEach(([key, value]) => form.append(key, String(value)));
    if (file) {
      // A connection that was quiet for a while may be closed, and a file is not sent a second time by itself.
      await api.get('/health', { timeout: 20000 });
      form.append('file', ...await filePart(file));
    }
    const res = await api.post('/chat/message', form, { timeout: file ? 180000 : 30000, onProgress });
    return res.message.chat_id;
  }
  function showSent(id) {
    setSending(null);
    if (id && id !== chatId) onChatId?.(id);
    else loadSoon();
  }

  async function sendVoice({ seconds, ...file }) {
    if (sending) return;
    setError('');
    let id = chatId;
    const progress = (p) => setSending(`Sending voice message: ${Math.round(p * 100)}%`);
    progress(0);
    try {
      id = await post({ audio_duration: seconds }, file, progress);
      setVoice(false);
    } catch (err) {
      setError(err.message);
    } finally {
      showSent(id);
    }
  }

  async function send() {
    const message = text.trim();
    if (sending || (!message && !photos.length)) return;
    setError('');
    let left = photos;
    let words = message;
    let id = chatId;
    const total = photos.length;
    try {
      do {
        const done = total - left.length;
        const progress = (p) => setSending(total ? `Sending photo ${done + 1} of ${total}: ${Math.round(p * 100)}%` : 'Sending…');
        progress(0);
        id = await post(words ? { text: words } : {}, left.length ? photoFile(left[0], `photo-${done + 1}`) : null, progress);
        // What was sent leaves the box at once, so trying again never sends it twice.
        words = '';
        setText('');
        left = left.slice(1);
        setPhotos(left);
      } while (left.length);
    } catch (err) {
      setError(err.message);
    } finally {
      showSent(id);
    }
  }

  const hasMessage = !!text.trim() || photos.length > 0;
  return (
    <KeyboardAvoidingView behavior="padding" style={s.fill}>
      {rows === null && !error ? <Loading label="Loading messages…" /> : (
        <FlatList
          style={s.fill}
          inverted={items.length > 0}
          data={items}
          keyExtractor={(b) => String(b.id)}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => <Bubble bubble={item} mine={item.from === role} onPhoto={setPhoto} onPayQuote={onPayQuote} />}
          ListEmptyComponent={error ? null : <Empty icon="message-circle" title={emptyTitle}>{emptyText}</Empty>}
        />
      )}
      {error ? <View style={s.errorWrap}><ErrorNote message={error} onRetry={voice ? undefined : hasMessage ? send : () => load()} /></View> : null}

      <View style={[s.composer, bottomInset && { paddingBottom: bottom + 8 }]}>
        {voice ? null : actions}
        {photos.length ? (
          <View style={s.previews}>
            {photos.map((p, i) => (
              <View key={p.uri}>
                <Image source={{ uri: p.uri }} style={s.preview} />
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} hitSlop={8} disabled={!!sending} onPress={() => setPhotos((old) => old.filter((x) => x !== p))} style={s.remove}>
                  <Icon name="x" size={15} color={colors.white} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
        {sending ? <T kind="small" accessibilityLiveRegion="polite" style={s.sending}>{sending}</T> : null}
        {voice ? <VoiceBar sending={sending} onSend={sendVoice} onClose={() => { setVoice(false); setError(''); }} /> : (
          <View style={s.row}>
            <IconButton name="camera" label="Take a photo" onPress={() => addPhotos(true)} disabled={!!sending || photos.length >= MAX_PHOTOS} />
            <IconButton name="image" label="Choose photos" onPress={() => addPhotos(false)} disabled={!!sending || photos.length >= MAX_PHOTOS} />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Write a message"
              placeholderTextColor="#74806d"
              accessibilityLabel="Message"
              multiline
              maxLength={5000}
              editable={!sending}
              style={s.box}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={hasMessage || sending ? 'Send' : 'Record a voice message'}
              onPress={hasMessage ? send : async () => { if (await askForMicrophone()) setVoice(true); }}
              disabled={!!sending}
              style={[s.send, sending && s.sendOff]}
            >
              {sending ? <ActivityIndicator color={colors.white} /> : <Icon name={hasMessage ? 'send' : 'mic'} size={20} color={colors.white} />}
            </Pressable>
          </View>
        )}
      </View>

      <Modal visible={!!photo} transparent animationType="fade" onRequestClose={() => setPhoto(null)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close photo" style={s.viewer} onPress={() => setPhoto(null)}>
          {photo ? <Image source={{ uri: photo }} style={s.full} resizeMode="contain" /> : null}
          <Text style={s.viewerHint}>Tap to close</Text>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  list: { padding: 14, gap: 8, flexGrow: 1 },
  day: { alignSelf: 'center', marginVertical: 10, fontFamily: fonts.strong, fontSize: 13, color: colors.soft },
  bubble: { maxWidth: '84%', borderRadius: 16, padding: 12, gap: 6 },
  mine: { alignSelf: 'flex-end', backgroundColor: '#dfe9c4', borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: 4 },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.ink },
  strong: { fontFamily: fonts.bold },
  link: { color: '#1f5fa8', textDecorationLine: 'underline' },
  time: { alignSelf: 'flex-end', fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.soft },
  photo: { width: 230, height: 230, maxWidth: '100%', borderRadius: 10, backgroundColor: colors.mist },
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 190, minHeight: 48, padding: 10, borderRadius: 10, backgroundColor: colors.mist },
  fileLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.greenDark },
  fileName: { fontFamily: fonts.body, fontSize: 13, color: colors.soft },
  quote: { gap: 0 },
  quoteLabel: { fontFamily: fonts.strong, fontSize: 14, color: colors.soft },
  quoteAmount: { fontFamily: fonts.title, fontSize: 28, lineHeight: 35, color: colors.ink },
  paid: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.pale, fontFamily: fonts.bold, fontSize: 14, color: colors.greenDark },
  unpaid: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.warnBg, fontFamily: fonts.bold, fontSize: 14, color: colors.warn },
  pay: { minHeight: 48, borderRadius: 10, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  payText: { fontFamily: fonts.bold, fontSize: 15, color: colors.white },
  errorWrap: { padding: 12 },
  composer: { borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 6, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  box: { flex: 1, minWidth: 0, minHeight: 48, maxHeight: 130, borderRadius: 24, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.paper, paddingHorizontal: 16, paddingVertical: 11, fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  send: { width: 48, height: 48, borderRadius: 24, marginLeft: 8, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  sendOff: { backgroundColor: '#a9b89c' },
  sending: { paddingHorizontal: 12, paddingBottom: 6 },
  previews: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 8 },
  preview: { width: 62, height: 62, borderRadius: 10, backgroundColor: colors.mist },
  remove: { position: 'absolute', top: -7, right: -7, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: '#0c150f', alignItems: 'center', justifyContent: 'center' },
  full: { width: '100%', height: '88%' },
  viewerHint: { fontFamily: fonts.strong, fontSize: 14, color: colors.pale, paddingTop: 12 },
});
