// Ebooks bought on the website. Google Play does not let an app sell or link to
// digital books outside its own billing, so this screen only downloads and opens.
import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, fileUrl } from '../api';
import { siteUrl } from '../../app-settings';
import { isSaved, openEbook, saveEbook } from '../ebookFiles';
import { colors, fonts } from '../theme';
import { Button, Empty, ErrorNote, Header, Loading, T } from '../ui';

const LANGUAGES = [['kn', 'Kannada'], ['en', 'English']];
// Covers live with the website; other uploads live with the backend.
const cover = (path) => (path?.startsWith('/images/')
  ? siteUrl + path.replace(/\.png$/, '.webp')
  : fileUrl(path));

export default function Ebooks({ farmer }) {
  const key = `ebooks:${farmer.id}`;
  const [books, setBooks] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState(null); // { id, percent }

  const load = useCallback(async () => {
    try {
      const { ebooks } = await api.get('/ebooks/mine', { timeout: 60000 });
      setBooks(ebooks);
      setError('');
      AsyncStorage.setItem(key, JSON.stringify(ebooks));
    } catch (err) {
      // Without internet, show the last list so saved books can be opened.
      const saved = await AsyncStorage.getItem(key);
      if (saved) setBooks((old) => old || JSON.parse(saved));
      setError(saved && err.status === 0 ? 'No internet. You can still open the ebooks saved on this phone.' : err.message);
    }
  }, [key]);
  useEffect(() => { load(); }, [load]);

  async function save(orderId, lang) {
    const id = `${orderId}-${lang}`;
    setWorking({ id, percent: 0 });
    setError('');
    try {
      await saveEbook(orderId, lang, (p) => setWorking({ id, percent: Math.round(p * 100) }));
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking(null);
    }
  }
  const open = (orderId, lang) => openEbook(orderId, lang)
    .catch(() => Alert.alert('No PDF app found', 'Install a PDF reader, such as Google Drive or Adobe Acrobat, and try again.'));

  return (
    <View style={s.fill}>
      <Header title="My ebooks" subtitle={`Bought with ${farmer.mobile}`} />
      <ScrollView
        contentContainerStyle={s.page}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <ErrorNote message={error} onRetry={load} />
        {!books && !error ? <Loading label="Loading your ebooks…" /> : null}
        {books?.length === 0 ? <Empty icon="book-open" title="No ebooks yet">Ebooks bought with this mobile number appear here.</Empty> : null}
        {books?.map((b) => (
          <View key={b.order_id} style={s.book}>
            <View style={s.row}>
              <Image source={{ uri: cover(b.cover) }} style={s.cover} resizeMode="cover" />
              <View style={s.info}>
                <Text style={s.crop}>{b.crop}</Text>
                <T kind="heading">{b.title}</T>
                {b.subtitle ? <T kind="small">{b.subtitle}</T> : null}
              </View>
            </View>
            {b.status !== 'paid' ? (
              <T style={{ color: colors.soft }}>Payment not confirmed yet. Pull down to check again.</T>
            ) : (
              <>
                <View style={s.password}>
                  <T kind="small">Password to open the PDF</T>
                  <Text selectable style={s.passwordText}>{b.mobile}</Text>
                </View>
                {LANGUAGES.map(([lang, name]) => {
                  const id = `${b.order_id}-${lang}`;
                  if (!b.languages.includes(lang)) return <T key={lang} kind="small">Not available in {name}</T>;
                  const busy = working?.id === id;
                  if (isSaved(b.order_id, lang) && !busy) {
                    return (
                      <View key={lang}>
                        <Button icon="book-open" title={`Open ${name} ebook`} onPress={() => open(b.order_id, lang)} />
                        <Pressable accessibilityRole="button" disabled={!!working} onPress={() => save(b.order_id, lang)} style={s.again}>
                          <Text style={s.againText}>Saved on this phone. Download again</Text>
                        </Pressable>
                      </View>
                    );
                  }
                  const title = !busy ? `Download ${name} ebook` : working.percent ? `Downloading ${working.percent}%` : 'Preparing your ebook…';
                  return <Button key={lang} plain icon="download" title={title} busy={busy} disabled={!!working} onPress={() => save(b.order_id, lang)} />;
                })}
              </>
            )}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { padding: 16, gap: 18, paddingBottom: 40 },
  book: { gap: 14, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  row: { flexDirection: 'row', gap: 14 },
  cover: { width: 84, height: 112, borderRadius: 8, backgroundColor: colors.mist },
  info: { flex: 1, gap: 3 },
  crop: { fontFamily: fonts.bold, fontSize: 14, color: colors.leaf },
  password: { backgroundColor: colors.mist, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  passwordText: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28, color: colors.ink },
  again: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  againText: { fontFamily: fonts.strong, fontSize: 14, color: colors.soft, textDecorationLine: 'underline' },
});
