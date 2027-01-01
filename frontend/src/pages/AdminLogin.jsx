// src/pages/AdminLogin.jsx
// Admin login: email and password, then a 6-digit code sent by email.
// Shares its look (fl- classes) with the farmer login.

import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import '../components/FarmerLogin.css';
import './AdminLogin.css';

const ADMIN_AUTH_KEY = 'adminAuth';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Problems that read the same on both steps; null when the step has its own words for it. */
function commonError(err) {
  if (!err?.response) return 'We could not reach the server. Check your internet and try again.';
  if (err.response.status === 429) return err.response.data?.message || 'Too many tries. Please wait a little and try again.';
  return null;
}

function EyeIcon({ open }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
      {!open && <line x1="3" y1="3" x2="21" y2="21" />}
    </svg>
  );
}

export default function AdminLogin() {
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/admin/dashboard';

  const [step, setStep] = useState('password'); // password | code
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(0);
  const [left, setLeft] = useState(0);
  const [otherSession, setOtherSession] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const formRef = useRef(null);

  // Counts down from the clock, so a new code or a sleeping tab never skews it.
  useEffect(() => {
    if (!expiresAt) return undefined;
    const tick = () => setLeft(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const expired = step === 'code' && left === 0;

  async function run(task, explain) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (err) {
      console.error('[AdminLogin]', err);
      setError(commonError(err) || explain(err));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function codeSent(ttl) {
    const seconds = Number(ttl) || 60;
    setCode('');
    setLeft(seconds);
    setExpiresAt(Date.now() + seconds * 1000);
  }

  function backToPassword() {
    setStep('password');
    setCode('');
    setExpiresAt(0);
    setNotice('');
    setError('');
  }

  function submitPassword(e) {
    e.preventDefault();
    // Read the boxes themselves: a browser can fill in a saved login without telling the page.
    const typedEmail = e.currentTarget.elements.email.value.trim();
    const typedPassword = e.currentTarget.elements.password.value;
    setEmail(typedEmail);
    setPassword(typedPassword);
    if (!typedEmail || !typedPassword) {
      setError('Enter your email and password.');
      e.currentTarget.elements[typedEmail ? 'password' : 'email'].focus();
      return undefined;
    }
    return run(async () => {
      const { data } = await api.post('/admin/login-start', { email: typedEmail, password: typedPassword }, { withCredentials: true });
      setOtherSession(!!data.existing_session);
      codeSent(data.ttl);
      setStep('code');
    }, (err) => ([400, 401].includes(err.response.status) ? 'Wrong email or password.' : 'We could not send the code. Please try again.'));
  }

  function verify(value) {
    if (value.length !== 6) return setError('Enter the 6-digit code.');
    return run(async () => {
      const { data } = await api.post('/admin/verify-otp', { email, code: value, force: otherSession }, { withCredentials: true });
      if (data.conflict) { setOtherSession(true); return; }
      localStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify({ ts: Date.now(), email }));
      navigate(from, { replace: true });
    }, (err) => {
      setCode('');
      formRef.current?.elements.code?.focus();
      const reason = err.response.data?.error;
      if (reason === 'no-preauth') { backToPassword(); return 'Please log in again.'; }
      if (reason === 'OTP expired') return 'This code has expired. Send a new one.';
      return err.response.status === 401 ? 'Wrong code. Please check your email and try again.' : 'We could not log you in. Please try again.';
    });
  }

  function changeCode(raw) {
    const value = raw.replace(/\D/g, '').slice(0, 6);
    setCode(value);
    setError('');
    // Logging out another device is always a deliberate press of the button.
    if (value.length === 6 && !otherSession) verify(value);
  }

  const resend = () => run(async () => {
    const { data } = await api.post('/admin/resend-otp', { email }, { withCredentials: true });
    codeSent(data.ttl);
    setNotice('We sent a new code. Use the newest email.');
    formRef.current?.elements.code?.focus();
  }, (err) => {
    if (err.response.status === 401) { backToPassword(); return 'Please log in again.'; }
    return 'We could not send a new code. Please try again.';
  });

  const errorId = error ? 'al-error' : undefined;

  return (
    <div className="fl-page al-page">
      <div className="fl">
        <aside className="fl-side">
          <img src="/1234.png" alt="" width="64" height="64" />
          <p className="fl-brand">AV Traders Agri Clinic</p>
          <p className="fl-headline">Clinic office, <em>all in one place.</em></p>
          <ul>
            <li>Answer farmers and send quotations</li>
            <li>See payments and ebook sales</li>
            <li>Update products and announcements</li>
          </ul>
        </aside>

        <section className="fl-panel" aria-labelledby="al-title">
          <div className="fl-steps">
            {step === 'code'
              ? <button type="button" className="fl-link" disabled={busy} onClick={() => backToPassword()}>← Back</button>
              : <span className="al-badge">Office use only</span>}
            <span>Step {step === 'code' ? 2 : 1} of 2</span>
          </div>

          {step === 'password' ? (
            <>
              <h1 id="al-title">Admin login</h1>
              <p className="fl-text">Enter your email and password. We will then email you a 6-digit code.</p>
              <form onSubmit={submitPassword} noValidate>
                <label className="fl-label" htmlFor="al-email">Email</label>
                <input id="al-email" name="email" className="fl-input" type="email" autoComplete="username" placeholder="you@example.com"
                  value={email} aria-invalid={!!error} aria-describedby={errorId}
                  onChange={(e) => { setEmail(e.target.value); setError(''); }} />

                <label className="fl-label al-gap" htmlFor="al-password">Password</label>
                <div className="al-password">
                  <input id="al-password" name="password" className="fl-input" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
                    value={password} aria-invalid={!!error} aria-describedby={errorId}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }} />
                  <button type="button" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    <EyeIcon open={showPassword} />
                  </button>
                </div>

                {error && <p className="fl-error" id="al-error" role="alert">{error}</p>}
                <button className="fl-submit" type="submit" disabled={busy}>{busy ? 'Sending code…' : 'Continue'}</button>
              </form>
              <p className="fl-resend">Are you a farmer? <Link className="fl-link" to="/farmers">Go to farmer login</Link></p>
            </>
          ) : (
            <>
              <h1 id="al-title">Check your email</h1>
              <p className="fl-text">We sent a 6-digit code to <strong className="al-email">{email}</strong></p>
              <form ref={formRef} onSubmit={(e) => { e.preventDefault(); verify(code); }} noValidate>
                {otherSession && (
                  <p className="al-warn">This account is open on another browser or device. Logging in here will log it out there.</p>
                )}
                <label className="fl-label" htmlFor="al-code">6-digit code</label>
                {/* One real input, drawn as six boxes, so autofill, paste and backspace just work. */}
                <div className={`fl-code ${error ? 'is-invalid' : ''}`}>
                  <input id="al-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
                    value={code} readOnly={busy} aria-invalid={!!error} aria-describedby={errorId}
                    onChange={(e) => changeCode(e.target.value)}
                    onPaste={(e) => { e.preventDefault(); changeCode(e.clipboardData.getData('text')); }} />
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} aria-hidden="true" className={i === Math.min(code.length, 5) ? 'is-next' : undefined}>{code[i] || ''}</span>
                  ))}
                </div>
                <p className={`al-time${expired ? ' over' : ''}`}>{expired ? 'This code has expired.' : <>Code works for <b>{clock(left)}</b></>}</p>
                {error && <p className="fl-error" id="al-error" role="alert">{error}</p>}
                <p className="fl-notice" role="status">{notice}</p>
                {expired
                  ? <button className="fl-submit" type="button" disabled={busy} onClick={resend}>{busy ? 'Sending code…' : 'Send a new code'}</button>
                  : <button className="fl-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Please wait…' : otherSession ? 'Log out there and log in here' : 'Log in'}</button>}
                {!expired && (
                  <p className="fl-resend">Didn’t get it? Check spam, or <button type="button" className="fl-link" disabled={busy} onClick={resend}>send a new code</button></p>
                )}
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
