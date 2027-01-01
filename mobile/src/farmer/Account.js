import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { phone, siteUrl, version } from '../../app-settings';
import { colors } from '../theme';
import { Button, ErrorNote, Header, T, useBackButton } from '../ui';
import ProfileForm from './ProfileForm';

export default function Account({ farmer, onName, onLogout }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useBackButton(() => {
    if (!editing) return false;
    setEditing(false);
    return true;
  });

  const confirmLogout = () => Alert.alert('Log out?', 'Ebooks saved on this phone will be removed. You can download them again after you log in.', [
    { text: 'Stay logged in', style: 'cancel' },
    {
      text: 'Log out',
      style: 'destructive',
      onPress: async () => {
        setBusy(true);
        setError('');
        try { await onLogout(); } catch (err) { setError(err.message); setBusy(false); }
      },
    },
  ]);

  if (editing) {
    return (
      <View style={s.fill}>
        <Header title="Your details" onBack={() => setEditing(false)} />
        <ProfileForm mobile={farmer.mobile} submitLabel="Save" onSaved={(name) => { onName(name); setSaved(true); setEditing(false); }} />
      </View>
    );
  }
  return (
    <View style={s.fill}>
      <Header title="Account" />
      <ScrollView contentContainerStyle={s.page}>
        <View>
          <T kind="title">{farmer.name || 'Farmer'}</T>
          <T style={{ color: colors.soft }}>+91 {farmer.mobile}</T>
        </View>
        {saved ? <T accessibilityLiveRegion="polite" style={{ color: colors.green }}>Your details are saved.</T> : null}
        <Button plain icon="edit-2" title="Change your details" onPress={() => { setSaved(false); setEditing(true); }} />
        <Button plain icon="phone" title="Call the clinic" onPress={() => Linking.openURL(`tel:${phone}`)} />
        <Button plain icon="shield" title="Privacy policy" onPress={() => Linking.openURL(`${siteUrl}/privacy-policy`)} />
        <ErrorNote message={error} />
        <Button plain icon="log-out" title="Log out" busy={busy} onPress={confirmLogout} />
        <T kind="small" style={s.center}>Version {version}</T>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 }, page: { padding: 20, gap: 16 }, center: { textAlign: 'center' } });
