import { useState } from 'react';
import { api } from '../api';
import { Button, ErrorNote, Field, LoginPage, T } from '../ui';
import OtpForm from '../OtpForm';

const step = { loginStep: true };

export default function Login({ expired, onDone }) {
  const [mobile, setMobile] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function start() {
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError('Enter your 10-digit mobile number, without +91.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/send-otp', { mobile }, step);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(code) {
    const { user } = await api.post('/auth/verify-otp', { mobile, code, role: 'farmer' }, step);
    await onDone(user);
  }

  return (
    <LoginPage title="Help for your crop" intro="Ask the clinic, send photos and read your ebooks, even without internet.">
      {sent ? (
        <OtpForm
          sentTo={`We sent a code on WhatsApp to ${mobile}.`}
          onVerify={verify}
          onResend={() => api.post('/auth/resend-otp', { mobile }, step)}
          onChange={() => setSent(false)}
          changeLabel="Change the number"
        />
      ) : (
        <>
          {expired ? <T>Please log in again to continue.</T> : null}
          <Field
            label="Mobile number"
            hint="Use the number you gave when buying an ebook."
            value={mobile}
            onChangeText={(v) => setMobile(v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '').slice(0, 12))}
            keyboardType="phone-pad"
            autoComplete="tel"
            onSubmitEditing={start}
          />
          <ErrorNote message={error} />
          <Button title="Get code on WhatsApp" onPress={start} busy={busy} />
        </>
      )}
    </LoginPage>
  );
}
