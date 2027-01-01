// The "enter the 6-digit code" step, shared by both logins.
import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { colors, fonts } from './theme';
import { Button, ErrorNote, Field, T } from './ui';

const WAIT = 30;

export default function OtpForm({ sentTo, onVerify, onResend, onChange, changeLabel }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(WAIT);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function run(kind, fn) {
    setBusy(kind);
    setError('');
    try { await fn(); } catch (err) { setError(err.message); } finally { setBusy(null); }
  }
  const verify = (value = code) => run('verify', () => onVerify(value));

  return (
    <>
      <T>{sentTo}</T>
      <Field
        label="6-digit code"
        value={code}
        onChangeText={(v) => {
          const digits = v.replace(/\D/g, '').slice(0, 6);
          setCode(digits);
          if (digits.length === 6 && code.length < 6 && !busy) verify(digits);
        }}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        maxLength={6}
        autoFocus
      />
      <ErrorNote message={error} />
      <Button title="Log in" busy={busy === 'verify'} disabled={code.length !== 6 || !!busy} onPress={() => verify()} />
      <Button
        plain
        title={wait > 0 ? `Send again in ${wait} seconds` : 'Send the code again'}
        disabled={wait > 0 || !!busy}
        busy={busy === 'resend'}
        onPress={() => run('resend', async () => { await onResend(); setCode(''); setWait(WAIT); })}
      />
      <Pressable accessibilityRole="button" onPress={onChange} hitSlop={10} disabled={!!busy}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.green, textAlign: 'center' }}>{changeLabel}</Text>
      </Pressable>
    </>
  );
}
