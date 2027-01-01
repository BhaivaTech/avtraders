import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';
import { api } from '../api';
import { Button, ErrorNote, Field, Loading } from '../ui';

const FIELDS = [
  ['full_name', 'Your name', true, { autoComplete: 'name', maxLength: 120 }],
  ['village', 'Village', true, { maxLength: 120 }],
  ['taluk', 'Taluk', true, { maxLength: 120 }],
  ['district', 'District', true, { maxLength: 120 }],
  ['pincode', 'Pincode', true, { keyboardType: 'number-pad', maxLength: 6 }],
  ['land_size', 'Land size (optional)', false, { maxLength: 60, placeholder: 'For example, 2 acres' }],
  ['crops_text', 'Crops you grow (optional)', false, { maxLength: 500, placeholder: 'For example, tomato, ginger' }],
];

export default function ProfileForm({ mobile, submitLabel, onSaved, onSkip }) {
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFailure('');
    try {
      const { profile } = await api.get('/auth/farmer-profile');
      setValues(profile);
    } catch (err) {
      setFailure(err.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save() {
    const problems = {};
    FIELDS.forEach(([key, label, required]) => {
      if (required && !String(values[key] || '').trim()) problems[key] = `${label} is needed.`;
    });
    if (!problems.pincode && !/^\d{6}$/.test(values.pincode.trim())) problems.pincode = 'Pincode has 6 digits.';
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    setFailure('');
    try {
      const body = Object.fromEntries(FIELDS.map(([key]) => [key, String(values[key] || '').trim()]));
      await api.post('/farmers/profile/save', { ...body, whatsapp: values.whatsapp || mobile });
      onSaved(body.full_name);
    } catch (err) {
      setFailure(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!values) return failure ? <ScrollView contentContainerStyle={s.form}><ErrorNote message={failure} onRetry={load} />{onSkip ? <Button plain title="Do this later" onPress={onSkip} /> : null}</ScrollView> : <Loading />;
  return (
    <KeyboardAvoidingView behavior="padding" style={s.fill}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.form}>
        {FIELDS.map(([key, label, , input]) => (
          <Field key={key} label={label} value={values[key]} error={errors[key]} onChangeText={(v) => setValues((old) => ({ ...old, [key]: v }))} {...input} />
        ))}
        <ErrorNote message={failure} />
        <Button title={submitLabel} busy={busy} onPress={save} />
        {onSkip ? <Button plain title="Do this later" disabled={busy} onPress={onSkip} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 }, form: { padding: 20, gap: 18, paddingBottom: 48 } });
