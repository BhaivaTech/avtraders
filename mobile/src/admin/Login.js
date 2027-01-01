import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { api } from '../api';
import { Button, ErrorNote, Field, LoginPage, T } from '../ui';
import OtpForm from '../OtpForm';

const step = { loginStep: true };
const MESSAGES = {
  'bad-credentials': 'The email or password is not correct.',
  'send-failed': 'The code could not be sent. Please try again.',
  'no-preauth': 'This took too long. Go back and enter your password again.',
  'bad-code': 'The code is not correct.',
};
const explain = (err) => {
  const code = err.data?.error;
  if (code && code !== 'validation_error') return new Error(MESSAGES[code] || code);
  return err;
};

export default function Login({ expired, onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const passwordInput = useRef(null);

  async function start() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) {
      setError('Enter your admin email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post('/admin/login-start', { email: email.trim(), password }, step);
      setPassword('');
      setSent(true);
    } catch (err) {
      setError(explain(err).message);
    } finally {
      setBusy(false);
    }
  }

  const post = (code, force) => api.post('/admin/verify-otp', { email: email.trim(), code, force }, step).catch((err) => { throw explain(err); });

  async function verify(code) {
    let result = await post(code, false);
    if (result.conflict) {
      const yes = await new Promise((resolve) => {
        Alert.alert('Already logged in', 'This account is open on another phone or computer. Log out there and continue here?', [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Continue here', onPress: () => resolve(true) },
        ], { onDismiss: () => resolve(false) });
      });
      if (!yes) return;
      result = await post(code, true);
    }
    if (!result.ok) throw new Error('Could not log in. Please try again.');
    await onDone();
  }

  return (
    <LoginPage title="AV Admin" intro="Read and answer farmer chats.">
      {sent ? (
        <OtpForm
          sentTo={`We sent a code to ${email.trim()}.`}
          onVerify={verify}
          onResend={() => api.post('/admin/resend-otp', { email: email.trim() }, step).catch((err) => { throw explain(err); })}
          onChange={() => setSent(false)}
          changeLabel="Go back"
        />
      ) : (
        <>
          {expired ? <T>Your login ended. Please log in again.</T> : null}
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" returnKeyType="next" onSubmitEditing={() => passwordInput.current?.focus()} />
          <Field label="Password" inputRef={passwordInput} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={start} />
          <ErrorNote message={error} />
          <Button title="Get login code" onPress={start} busy={busy} />
        </>
      )}
    </LoginPage>
  );
}
