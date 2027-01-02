// Sends a quotation or tracking details into a farmer's chat.
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { rupees } from '../messages';
import { choosePhotos, photoFile } from '../photos';
import { colors } from '../theme';
import { Button, ErrorNote, Field, Header, Icon, T, useBackButton } from '../ui';
import { deletePickedFiles, filePart, pickFile } from '../uploads';
import { cleanAmount, fileSize, plainName, QUOTE_TYPES, quotationProblem, TRACK_LINK, trackingProblem } from './checks';
import useUpload from './useUpload';

function QuotationFile({ file, disabled, add, onChange, onError }) {
  const choose = () => add(async () => {
    try {
      const picked = await pickFile(QUOTE_TYPES);
      if (picked) onChange(picked);
    } catch {
      onError('This file could not be opened. Save it on the phone first, then choose it again.');
    }
  });
  const photograph = () => add(async () => {
    const [photo] = await choosePhotos(true, { quality: 0.7 });
    if (photo) onChange(photoFile(photo, 'quotation'));
  });
  return (
    <View style={s.fileBox}>
      <T kind="label">Quotation file</T>
      {file ? (
        <View style={s.file}>
          {file.type?.startsWith('image/')
            ? <Image source={{ uri: file.uri }} style={s.photo} resizeMode="contain" accessibilityLabel="The chosen photo" />
            : <Icon name="file-text" size={26} color={colors.green} />}
          <View style={s.fileText}>
            <T kind="heading">{file.name}</T>
            {file.size ? <T kind="small">{fileSize(file.size)}</T> : null}
          </View>
        </View>
      ) : <T kind="small">PDF, JPG, PNG or WebP, up to 15 MB</T>}
      <Button plain icon="file-plus" title={file ? 'Choose another file' : 'Choose PDF or photo'} disabled={disabled} onPress={choose} />
      <Button plain icon="camera" title={file ? 'Take a new photo' : 'Take a photo'} disabled={disabled} onPress={photograph} />
    </View>
  );
}

/** `mode`: "quotation" or "tracking". `chat`: { id, name, mobile } */
export default function SendToFarmer({ mode, chat, onBack, onSent }) {
  const quotation = mode === 'quotation';
  const [amount, setAmount] = useState('');
  const [file, setFile] = useState(null);
  const [number, setNumber] = useState('');
  const [link, setLink] = useState(TRACK_LINK);
  const [error, setError] = useState('');
  const { percent, sending, adding, add, once, send, askToStop } = useUpload();
  useEffect(() => deletePickedFiles, []);

  const leave = () => (sending ? askToStop() : onBack());
  useBackButton(() => { leave(); return true; });

  async function submit() {
    const problem = quotation ? quotationProblem({ amount, file }) : trackingProblem({ number, link });
    setError(problem);
    if (problem) return;
    try {
      if (quotation) {
        const form = new FormData();
        form.append('chat_id', String(chat.id));
        form.append('amount', amount);
        form.append('original_name', String(file.name).slice(0, 255));
        form.append('file', ...await filePart({ ...file, name: plainName(file.name, 'quotation') }));
        await send('post', '/quotes/upload', form);
      } else {
        await send('post', '/chat/lr', { chat_id: chat.id, lr_number: number.trim(), tracking_link: link.trim() });
      }
      onSent();
    } catch (err) {
      setError(err.unsure ? 'No answer came back, so it may already be sent. Look in the chat before you send it again.' : err.message);
    }
  }

  const title = quotation ? 'Send quotation' : 'Send tracking';
  const busyTitle = quotation && percent < 99 ? `Sending ${percent}%` : 'Sending…';
  return (
    <KeyboardAvoidingView behavior="padding" style={s.fill}>
      <Header title={title} onBack={leave} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
        <View style={s.to}>
          <T kind="small">To</T>
          <T kind="heading">{chat.name || 'Farmer'}</T>
          <T>+91 {chat.mobile}</T>
        </View>
        {quotation ? (
          <>
            <Field label="Amount (₹)" value={amount} onChangeText={(t) => setAmount(cleanAmount(t))} keyboardType="decimal-pad" maxLength={10} editable={!sending} placeholder="For example 1250" />
            <QuotationFile file={file} disabled={sending || adding} add={add} onChange={(f) => { setFile(f); setError(''); }} onError={setError} />
          </>
        ) : (
          <>
            <Field label="LR or tracking number" value={number} onChangeText={setNumber} autoCapitalize="characters" autoCorrect={false} maxLength={50} editable={!sending} />
            <Field label="Tracking link" hint="This is the VRL page. Change it if you used another courier." value={link} onChangeText={setLink} keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={500} editable={!sending} />
          </>
        )}
        <ErrorNote message={error} />
        <Button icon="send" title={sending ? busyTitle : adding ? 'Opening the file…' : quotation && Number(amount) > 0 ? `Send quotation for ${rupees(amount)}` : title} busy={sending || adding} onPress={() => once(submit)} />
        <T kind="small">{quotation ? 'The farmer gets it in the chat straight away and can pay on the website.' : 'The farmer gets it in the chat straight away. The chat is then marked Sent.'}</T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  page: { padding: 20, gap: 20, paddingBottom: 48 },
  to: { padding: 14, borderRadius: 14, backgroundColor: colors.mist },
  fileBox: { gap: 10 },
  file: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  fileText: { flex: 1, gap: 2 },
  photo: { width: 84, height: 112, borderRadius: 8, backgroundColor: colors.mist },
});
