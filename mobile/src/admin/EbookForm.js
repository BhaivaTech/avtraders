// Adds an ebook to the website, or changes its price, words, PDFs and cover.
import { useEffect, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { coverUrl } from '../api';
import { choosePhotos, photoFile } from '../photos';
import { colors } from '../theme';
import { Button, Chips, ErrorNote, Field, Header, Icon, T, useBackButton } from '../ui';
import { deletePickedFiles, filePart, pickFile } from '../uploads';
import { cleanAmount, ebookProblem, EDITIONS, fileSize, PDF, plainName, STATUSES } from './checks';
import useUpload from './useUpload';

function PdfBox({ language, current, file, disabled, onPress }) {
  return (
    <View style={s.box}>
      <T kind="label">{language} PDF</T>
      {file ? (
        <View style={s.file}>
          <Icon name="file-text" size={24} color={colors.green} />
          <View style={s.fill}><T kind="heading">{file.name}</T><T kind="small">New file, {fileSize(file.size)}</T></View>
        </View>
      ) : <T kind="small">{current ? `Now: ${current}. A new file replaces it for past buyers too.` : `Not uploaded. Farmers see “Not available in ${language}”.`}</T>}
      <Button plain icon="file-plus" title={file ? 'Choose another PDF' : current ? 'Replace PDF' : 'Choose PDF'} label={`${current || file ? 'Replace' : 'Choose'} ${language} PDF`} disabled={disabled} onPress={onPress} />
    </View>
  );
}

/** `book` is {} for a new one. `active` is false while a chat covers this page. */
export default function EbookForm({ book, active, onBack, onSaved }) {
  const [form, setForm] = useState({
    crop: book.crop || '', title: book.title || '', subtitle: book.subtitle || '',
    price: book.price ? String(book.price) : '', status: book.status || 'coming_soon',
  });
  const [files, setFiles] = useState({}); // pdf_kn, pdf and cover, when newly chosen
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState('');
  const { percent, sending, adding, add, once, send, askToStop } = useUpload();
  useEffect(() => deletePickedFiles, []);

  function leave() {
    if (sending) askToStop();
    else if (!changed) onBack();
    else {
      Alert.alert('Leave without saving?', 'Your changes will be lost.', [
        { text: 'Stay here', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: onBack },
      ]);
    }
  }
  useBackButton(() => {
    if (!active) return false;
    leave();
    return true;
  });

  const set = (name) => (value) => { setForm((f) => ({ ...f, [name]: value })); setChanged(true); };
  const field = (name) => ({ value: form[name], onChangeText: set(name), editable: !sending });
  const addFile = (name, file) => { setFiles((f) => ({ ...f, [name]: file })); setChanged(true); setError(''); };

  async function choosePdf(name) {
    try {
      const file = await pickFile(PDF);
      if (file) addFile(name, file);
    } catch {
      setError('This PDF could not be opened. Save it on the phone first, then choose it again.');
    }
  }
  async function chooseCover() {
    const [photo] = await choosePhotos(false, { quality: 0.6 });
    if (photo) addFile('cover', photoFile(photo, 'cover'));
  }

  async function save() {
    const problem = ebookProblem(form, files, book);
    setError(problem);
    if (problem) return;
    try {
      const body = new FormData();
      Object.entries({ ...form, price: form.price || '0' }).forEach(([key, value]) => body.append(key, value));
      for (const [key, language] of EDITIONS) {
        if (files[key]) body.append(key, ...await filePart({ ...files[key], name: plainName(files[key].name, `ebook-${language.toLowerCase()}`) }));
      }
      if (files.cover) body.append('cover', ...await filePart(files.cover));
      const { ebook } = await send(book.id ? 'put' : 'post', `/ebooks/admin${book.id ? `/${book.id}` : ''}`, body);
      onSaved(ebook);
    } catch (err) {
      setError(err.unsure ? 'No answer came back, so it may already be saved. Go back and check the ebook before you try again.' : err.message);
    }
  }

  const uploading = Object.keys(files).length > 0;
  const busyTitle = !uploading ? 'Saving…' : percent < 99 ? `Uploading ${percent}%` : 'Checking the files…';
  const cover = files.cover?.uri || coverUrl(book.cover);
  return (
    <KeyboardAvoidingView behavior="padding" style={s.fill}>
      <Header title={book.id ? `Edit ${book.crop}` : 'Add ebook'} onBack={leave} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
        <Field label="Crop" maxLength={120} placeholder="For example Ginger" {...field('crop')} />
        <Field label="Title" maxLength={180} {...field('title')} />
        <Field label="Subtitle" maxLength={255} {...field('subtitle')} />
        <Field label="Price (₹)" keyboardType="decimal-pad" maxLength={9} placeholder="For example 199" {...field('price')} onChangeText={(t) => set('price')(cleanAmount(t))} />
        <View style={s.box} pointerEvents={sending ? 'none' : 'auto'}>
          <T kind="label">On the website</T>
          <Chips options={STATUSES} value={form.status} onChange={set('status')} />
        </View>
        {EDITIONS.map(([key, language, saved]) => (
          <PdfBox key={key} language={language} current={book[saved]} file={files[key]} disabled={sending || adding} onPress={() => add(() => choosePdf(key))} />
        ))}
        <T kind="small">Use PDFs without a password, up to 45 MB together. Each farmer’s copy is locked with their phone number when they download it.</T>
        <View style={s.box}>
          <T kind="label">Cover picture</T>
          {cover ? <Image source={{ uri: cover }} style={s.cover} resizeMode="contain" accessibilityLabel="Cover picture" /> : null}
          <Button plain icon="image" title={cover ? 'Change cover' : 'Choose cover'} disabled={sending || adding} onPress={() => add(chooseCover)} />
        </View>
        <ErrorNote message={error} />
        <Button title={sending ? busyTitle : adding ? 'Opening the file…' : 'Save ebook'} busy={sending || adding} onPress={() => once(save)} />
        {sending && uploading
          ? <Button plain title="Stop" onPress={askToStop} />
          : <T kind="small">Farmers see the change on the website straight away.</T>}
        {sending && uploading ? <T kind="small">Keep this page open until it finishes.</T> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: 'transparent' },
  page: { padding: 20, gap: 20, paddingBottom: 48 },
  box: { gap: 10 },
  file: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  cover: { width: 120, height: 160, borderRadius: 8, backgroundColor: colors.mist },
});
