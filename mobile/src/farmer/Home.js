import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, fileUrl } from '../api';
import { phone } from '../../app-settings';
import { dayLabel } from '../messages';
import { colors, fonts } from '../theme';
import { ErrorNote, Icon, Loading, T } from '../ui';

function Action({ icon, title, text, onPress, main }) {
  const fg = main ? colors.white : colors.ink;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.action, main && s.actionMain, pressed && { opacity: 0.85 }]}>
      <Icon name={icon} size={26} color={main ? colors.pale : colors.green} />
      <View style={s.fill}>
        <Text style={[s.actionTitle, { color: fg }]}>{title}</Text>
        <Text style={[s.actionText, main && { color: colors.pale }]}>{text}</Text>
      </View>
      <Icon name="chevron-right" size={22} color={main ? colors.pale : colors.soft} />
    </Pressable>
  );
}

export default function Home({ farmer, newMessage, onOpen }) {
  const { top } = useSafeAreaInsets();
  const [news, setNews] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setNews((await api.get('/announcements')).items);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const firstName = farmer.name.trim().split(/\s+/)[0];
  return (
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <View style={[s.top, { paddingTop: top + 24 }]}>
        <Image source={require('../../assets/logo.png')} style={s.logo} accessibilityLabel="AV Traders" />
        <Text style={s.hello}>{firstName ? `Namaskara, ${firstName}` : 'Namaskara'}</Text>
        <Text style={s.helloText}>How is your crop today?</Text>
      </View>
      <View style={s.actions}>
        <Action main icon="message-circle" title="Ask about your crop" text={newMessage ? 'You have a new reply' : 'Send a photo and your question'} onPress={() => onOpen('chat')} />
        <Action icon="book-open" title="My ebooks" text="Download once, read without internet" onPress={() => onOpen('ebooks')} />
        <Action icon="phone" title="Call the clinic" text={phone.replace('+91', '+91 ')} onPress={() => Linking.openURL(`tel:${phone}`)} />
      </View>

      <View style={s.news}>
        <T kind="title">Announcements</T>
        <ErrorNote message={error} onRetry={load} />
        {!news && !error ? <Loading label="Loading announcements…" /> : null}
        {news?.length === 0 ? <T style={{ color: colors.soft }}>No announcements right now.</T> : null}
        {news?.map((n) => (
          <View key={n.id} style={s.item}>
            {n.image_url ? <Image source={{ uri: fileUrl(n.image_url) }} style={s.image} resizeMode="cover" /> : null}
            {n.title ? <T kind="heading">{n.title}</T> : null}
            {n.body || n.message ? <T>{n.body || n.message}</T> : null}
            <T kind="small">{dayLabel(n.starts_at || n.created_at)}</T>
            {/^https?:\/\//i.test(n.link_url || '') ? (
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL(n.link_url)} style={s.more}><Text style={s.moreText}>Read more</Text></Pressable>
            ) : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { backgroundColor: colors.greenDark, paddingHorizontal: 22, paddingBottom: 54 },
  logo: { width: 52, height: 52, marginBottom: 16 },
  hello: { fontFamily: fonts.title, fontSize: 32, lineHeight: 39, color: colors.white },
  helloText: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25, color: colors.pale },
  actions: { marginTop: -30, paddingHorizontal: 16, gap: 12 },
  action: { minHeight: 82, borderRadius: 16, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  actionMain: { backgroundColor: colors.green, borderColor: colors.green },
  actionTitle: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 25 },
  actionText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.soft },
  news: { padding: 20, paddingTop: 34, gap: 16, paddingBottom: 40 },
  item: { gap: 8, paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: colors.line },
  image: { width: '100%', height: 170, borderRadius: 12, backgroundColor: colors.mist },
  more: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  moreText: { fontFamily: fonts.bold, fontSize: 16, color: colors.green, textDecorationLine: 'underline' },
});
