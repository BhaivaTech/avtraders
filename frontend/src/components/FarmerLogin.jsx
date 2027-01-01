// src/components/FarmerLogin.jsx
// Farmer login: mobile number, details (new farmers only), WhatsApp code.
import React, { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import './FarmerLogin.css';

const RESEND_SECONDS = 30;
const digits = (v, max) => String(v || '').replace(/\D/g, '').slice(0, max);

/** Accepts pasted or autofilled numbers such as "+91 98765 43210". */
function toMobile(value) {
  const d = String(value || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return d.slice(2);
  if (d.length === 11 && d.startsWith('0')) return d.slice(1);
  return d.slice(0, 10);
}

function errorText(err, fallback) {
  if (!err?.response) return 'No connection to the server. Check your internet and try again.';
  const { message } = err.response.data || {};
  if (message === 'Invalid OTP') return 'That code is not right. Check it and try again.';
  return typeof message === 'string' && message ? message : fallback;
}

const FIELDS = [
  { name: 'full_name', label: 'Full name', autoComplete: 'name', wide: true, check: (v) => v.length >= 2 || 'Enter your full name' },
  { name: 'whatsapp', label: 'WhatsApp number', type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', wide: true, clean: toMobile, check: (v) => v.length === 10 || 'Enter a 10-digit WhatsApp number' },
  { name: 'village', label: 'Village', check: (v) => !!v || 'Enter your village' },
  { name: 'taluk', label: 'Taluk', check: (v) => !!v || 'Enter your taluk' },
  { name: 'district', label: 'District', check: (v) => !!v || 'Enter your district' },
  { name: 'pincode', label: 'PIN code', inputMode: 'numeric', autoComplete: 'postal-code', clean: (v) => digits(v, 6), check: (v) => v.length === 6 || 'Enter a 6-digit PIN code' },
  { name: 'land_size', label: 'Land size', optional: true, placeholder: 'e.g. 2 acres' },
  { name: 'crops_text', label: 'Crops you grow', optional: true, placeholder: 'e.g. tomato, ginger' },
];
const EMPTY_PROFILE = Object.fromEntries(FIELDS.map((f) => [f.name, '']));

const COPY = {
  mobile: { title: 'Welcome, farmer', text: 'Enter your mobile number. We’ll send a 6-digit code to your WhatsApp.' },
  details: { title: 'Tell us about your farm', text: 'You only need to do this once. You can change it later in your profile.' },
  code: { title: 'Check your WhatsApp' },
};

/**
 * @param {boolean} forEbook  the farmer came here to buy or open an ebook
 * @param {(mobile: string, profile: object|null) => Promise<void>} onVerified
 */
export default function FarmerLogin({ forEbook = false, onVerified }) {
  const [step, setStep] = useState('mobile');
  const [mobile, setMobile] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [fieldErrors, setFieldErrors] = useState({});
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const formRef = useRef(null);
  const working = useRef(false);

  useEffect(() => {
    formRef.current?.querySelector('input')?.focus();
  }, [step]);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  /** Runs one request at a time and shows its failure on the form. */
  async function run(task, fallback, onFail) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (err) {
      console.error('[FarmerLogin]', err);
      setError(err.userMessage || errorText(err, fallback));
      onFail?.();
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function sendCode(path = '/auth/send-otp') {
    await api.post(path, { mobile }, { timeout: 90000 });
    setCode('');
    setWait(RESEND_SECONDS);
    setStep('code');
  }

  function submitMobile(e) {
    e.preventDefault();
    if (mobile.length !== 10) return setError('Enter your 10-digit mobile number.');
    return run(async () => {
      const { data } = await api.get(`/auth/exists/${mobile}`);
      if (data?.user?.blocked) {
        throw Object.assign(new Error('blocked'), { userMessage: 'This account is blocked. Please contact AV Traders for help.' });
      }
      setIsNew(!data?.user);
      if (data?.user) return sendCode();
      setProfile((p) => ({ ...p, whatsapp: p.whatsapp || mobile }));
      return setStep('details');
    }, 'We could not send the code. Please try again.');
  }

  function submitDetails(e) {
    e.preventDefault();
    const found = {};
    FIELDS.forEach((f) => {
      const result = f.check?.(profile[f.name].trim());
      if (typeof result === 'string') found[f.name] = result;
    });
    setFieldErrors(found);
    const first = FIELDS.find((f) => found[f.name]);
    if (first) return formRef.current.elements[first.name].focus();
    return run(() => sendCode(), 'We could not send the code. Please try again.');
  }

  function verify(value) {
    if (value.length !== 6) return setError('Enter the 6-digit code.');
    return run(async () => {
      await api.post('/auth/verify-otp', { mobile, code: value, role: 'farmer' });
      await onVerified(mobile, isNew ? profile : null);
    }, 'We could not check the code. Please try again.', () => {
      setCode('');
      formRef.current?.elements.code?.focus();
    });
  }

  function changeCode(e) {
    const value = digits(e.target.value, 6);
    setCode(value);
    setError('');
    if (value.length === 6) verify(value);
  }

  function goTo(next) {
    setError('');
    setNotice('');
    setCode('');
    setStep(next);
  }

  const total = isNew ? 3 : 2;
  const position = step === 'mobile' ? 1 : step === 'details' ? 2 : total;
  const errorId = error ? 'fl-error' : undefined;

  return (
    <div className="fl">
      <aside className="fl-side">
        <img src="/1234.png" alt="" width="64" height="64" />
        <p className="fl-brand">AV Traders Agri Clinic</p>
        <p className="fl-headline">{forEbook ? <>Your crop’s own doctor, <em>in your hands.</em></> : <>Good advice, <em>close to your field.</em></>}</p>
        <ul>
          <li>Send crop photos and ask our team</li>
          <li>Receive quotations and pay online</li>
          <li>Buy and download crop ebooks</li>
        </ul>
      </aside>

      <section className="fl-panel" aria-labelledby="fl-title">
        {step !== 'mobile' && (
          <div className="fl-steps">
            <button type="button" className="fl-link" disabled={busy} onClick={() => goTo(step === 'code' && isNew ? 'details' : 'mobile')}>← Back</button>
            <span>Step {position} of {total}</span>
          </div>
        )}
        <h1 id="fl-title">{step === 'mobile' && forEbook ? 'Log in for your ebooks' : COPY[step].title}</h1>
        <p className="fl-text">
          {step === 'code'
            ? <>We sent a 6-digit code to <strong>+91 {mobile.slice(0, 5)} {mobile.slice(5)}</strong>. <button type="button" className="fl-link" disabled={busy} onClick={() => goTo('mobile')}>Change number</button></>
            : COPY[step].text}
        </p>

        {step === 'mobile' && (
          <form ref={formRef} onSubmit={submitMobile} noValidate>
            <label className="fl-label" htmlFor="fl-mobile">Mobile number</label>
            <div className={`fl-mobile ${error ? 'is-invalid' : ''}`}>
              <span aria-hidden="true">+91</span>
              <input id="fl-mobile" name="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210"
                value={mobile} aria-invalid={!!error} aria-describedby={errorId}
                onChange={(e) => { setMobile(toMobile(e.target.value)); setError(''); }} />
            </div>
            {error && <p className="fl-error" id="fl-error" role="alert">{error}</p>}
            <button className="fl-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Continue'}</button>
          </form>
        )}

        {step === 'details' && (
          <form ref={formRef} onSubmit={submitDetails} noValidate>
            <div className="fl-grid">
              {FIELDS.map(({ name, label, optional, wide, clean, check, ...input }) => (
                <div key={name} className={wide ? 'is-wide' : undefined}>
                  <label className="fl-label" htmlFor={`fl-${name}`}>{label}{optional && <span> (optional)</span>}</label>
                  <input id={`fl-${name}`} name={name} className="fl-input" type="text" {...input}
                    value={profile[name]} required={!optional}
                    aria-invalid={!!fieldErrors[name]} aria-describedby={fieldErrors[name] ? `fl-${name}-error` : undefined}
                    onChange={(e) => {
                      const value = clean ? clean(e.target.value) : e.target.value;
                      setProfile((p) => ({ ...p, [name]: value }));
                      setFieldErrors((all) => ({ ...all, [name]: undefined }));
                    }} />
                  {fieldErrors[name] && <p className="fl-field-error" id={`fl-${name}-error`}>{fieldErrors[name]}</p>}
                </div>
              ))}
            </div>
            {error && <p className="fl-error" role="alert">{error}</p>}
            <button className="fl-submit" type="submit" disabled={busy}>{busy ? 'Sending code…' : 'Send code on WhatsApp'}</button>
          </form>
        )}

        {step === 'code' && (
          <form ref={formRef} onSubmit={(e) => { e.preventDefault(); verify(code); }} noValidate>
            <label className="fl-label" htmlFor="fl-code">6-digit code</label>
            {/* One real input, drawn as six boxes, so autofill, paste and backspace just work. */}
            <div className={`fl-code ${error ? 'is-invalid' : ''}`}>
              <input id="fl-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={code} readOnly={busy} aria-invalid={!!error} aria-describedby={errorId} onChange={changeCode}
                onPaste={(e) => { e.preventDefault(); changeCode({ target: { value: e.clipboardData.getData('text') } }); }} />
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i} aria-hidden="true" className={i === Math.min(code.length, 5) ? 'is-next' : undefined}>{code[i] || ''}</span>
              ))}
            </div>
            {error && <p className="fl-error" id="fl-error" role="alert">{error}</p>}
            <p className="fl-notice" role="status">{notice}</p>
            <button className="fl-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Please wait…' : 'Log in'}</button>
            <p className="fl-resend">
              Didn’t get it?{' '}
              {wait > 0 ? <span>Send again in {wait}s</span> : (
                <button type="button" className="fl-link" disabled={busy}
                  onClick={() => run(async () => { await sendCode('/auth/resend-otp'); setNotice('We sent a new code.'); formRef.current?.elements.code?.focus(); }, 'We could not send a new code. Please try again.')}>
                  Send again
                </button>
              )}
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
