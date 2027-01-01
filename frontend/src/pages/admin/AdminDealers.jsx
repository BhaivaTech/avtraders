// Dealer applications (/admin/dealers): a list on the left, the chosen dealer on the right.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import './AdminDealers.css';

const TABS = [['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']];
const STATUS = { pending: 'Waiting for review', approved: 'Approved', rejected: 'Rejected' };
const DOCUMENTS = { gst: 'GST certificate', insecticide: 'Insecticide licence' };
const HISTORY = { REGISTER_SUBMIT: 'Application sent by dealer', APPROVED: 'Approved', REJECTED: 'Rejected' };
const EMPTY = { pending: 'No applications are waiting.', approved: 'No approved dealers yet.', rejected: 'No rejected applications.', all: 'No dealers have applied yet.' };
const VIEWABLE = ['application/pdf', 'image/jpeg', 'image/png'];

const day = (value) => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const dayTime = (value) => value ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
const historyTitle = (action) => HISTORY[action] || action.toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const problem = (ex, text) => ex.response?.data?.message || text;

function StatusTag({ dealer }) {
  return <span className={`dl-status ${dealer.status}`}>{dealer.blocked ? 'Blocked' : STATUS[dealer.status]}</span>;
}

function Documents({ dealer, documents, onError }) {
  const [working, setWorking] = useState(null);

  async function open(doc, save) {
    // The tab must open during the click, or the browser blocks it.
    const tab = save ? null : window.open('', '_blank');
    setWorking(doc.id); onError('');
    try {
      const { data } = await api.get(`/admin/dealers/${dealer.id}/documents/${doc.id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      if (tab && VIEWABLE.includes(data.type)) tab.location = url;
      else {
        tab?.close();
        const link = document.createElement('a');
        link.href = url; link.download = doc.file_name; link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      tab?.close();
      onError('Could not open this document. Please try again.');
    } finally { setWorking(null); }
  }

  if (!documents.length) return <p className="dl-soft">No documents were uploaded.</p>;
  return (
    <ul className="dl-docs">
      {documents.map((doc) => {
        const name = DOCUMENTS[doc.type] || doc.type;
        return (
          <li key={doc.id}>
            <div><strong>{name}</strong><span className="dl-soft">{doc.file_name}</span></div>
            <button type="button" className="btn ghost" disabled={working === doc.id} aria-label={`View ${name}`} onClick={() => open(doc, false)}>{working === doc.id ? 'Opening…' : 'View'}</button>
            <button type="button" className="btn ghost" disabled={working === doc.id} aria-label={`Download ${name}`} onClick={() => open(doc, true)}>Download</button>
          </li>
        );
      })}
    </ul>
  );
}

function Decision({ dealer, busy, onDecide }) {
  const [step, setStep] = useState('');
  const [reason, setReason] = useState('');
  if (step === 'approve') return (
    <div className="dl-decision">
      <p><strong>Approve {dealer.firm_name}?</strong> They will be told by message and can then see dealer prices. This can’t be undone here.</p>
      <div className="dl-actions">
        <button type="button" className="btn primary" autoFocus disabled={busy} onClick={() => onDecide('approve')}>{busy ? 'Saving…' : 'Yes, approve'}</button>
        <button type="button" className="btn ghost" disabled={busy} onClick={() => setStep('')}>Cancel</button>
      </div>
    </div>
  );
  if (step === 'reject') return (
    <form className="dl-decision" onSubmit={(e) => { e.preventDefault(); onDecide('reject', reason.trim()); }}>
      <label htmlFor="dl-reason"><strong>Why are you rejecting it?</strong></label>
      <p className="dl-soft" id="dl-reason-help">The dealer will see this, so say what they should correct. They can apply again.</p>
      <textarea id="dl-reason" className="input" aria-describedby="dl-reason-help" autoFocus rows={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="dl-actions">
        <button type="submit" className="btn danger" disabled={busy || !reason.trim()}>{busy ? 'Saving…' : 'Reject application'}</button>
        <button type="button" className="btn ghost" disabled={busy} onClick={() => setStep('')}>Cancel</button>
      </div>
    </form>
  );
  return (
    <div className="dl-decision dl-actions">
      <button type="button" className="btn primary" onClick={() => setStep('approve')}>Approve dealer</button>
      <button type="button" className="btn danger" onClick={() => setStep('reject')}>Reject</button>
    </div>
  );
}

function Application({ detail, busy, error, message, onError, onDecide, onClose }) {
  const { dealer, documents, audit } = detail;
  const facts = [
    ['Mobile', <a href={`tel:+91${dealer.phone}`}>+91 {dealer.phone}</a>],
    ['Email', dealer.email ? <a href={`mailto:${dealer.email}`}>{dealer.email}</a> : 'Not given'],
    ['GST number', dealer.gst],
    ['Applied on', day(dealer.created_at)],
    ['Address', `${dealer.village_post}, ${dealer.taluk}, ${dealer.district} – ${dealer.pincode}`],
  ];
  return (
    <>
      <button type="button" className="dl-back" onClick={onClose}>← All dealers</button>
      <div className="dl-detail-head">
        <div><h2>{dealer.firm_name}</h2><p className="dl-soft">{dealer.name}</p></div>
        <StatusTag dealer={dealer} />
      </div>
      {message && <p role="status" className={`dl-note ${message.warn ? 'warn' : 'good'}`}>{message.text}</p>}
      {error && <p role="alert" className="dl-note bad">{error}</p>}
      {dealer.status === 'rejected' && dealer.rejection_reason && <p className="dl-note bad"><strong>Reason given:</strong> {dealer.rejection_reason}</p>}
      <dl className="dl-facts">
        {facts.map(([label, value]) => <div key={label} className={label === 'Address' ? 'wide' : ''}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <h3>Documents to check</h3>
      <Documents dealer={dealer} documents={documents} onError={onError} />
      {dealer.status === 'pending' && !dealer.blocked && <Decision dealer={dealer} busy={busy} onDecide={onDecide} />}
      {audit.length > 0 && <>
        <h3>History</h3>
        <ol className="dl-history">
          {audit.map((a) => (
            <li key={a.id}>
              <strong>{historyTitle(a.action)}</strong>
              <span className="dl-soft">{[dayTime(a.created_at), a.actor_role === 'admin' && a.actor_id && `by ${/^\d+$/.test(a.actor_id) ? `admin ${a.actor_id}` : a.actor_id}`].filter(Boolean).join(' · ')}</span>
              {a.action === 'REJECTED' && a.note && <p>{a.note}</p>}
            </li>
          ))}
        </ol>
      </>}
    </>
  );
}

export default function AdminDealers() {
  const [status, setStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const [list, setList] = useState(null); // { status, dealers, counts }
  const [listError, setListError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null); // { text, warn }
  const [busy, setBusy] = useState(false);
  const wantedStatus = useRef(status);
  const wantedId = useRef(null);
  const panel = useRef(null);
  const listTop = useRef(0);

  async function load() {
    const asked = wantedStatus.current;
    try {
      const { data } = await api.get('/admin/dealers', { params: { status: asked } });
      if (asked !== wantedStatus.current) return;
      setList({ status: asked, ...data }); setListError('');
    } catch (ex) {
      if (asked === wantedStatus.current) setListError(problem(ex, 'Could not load the dealers.'));
    }
  }
  useEffect(() => {
    wantedStatus.current = status;
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [status]);

  async function fetchDetail(id) {
    try {
      const { data } = await api.get(`/admin/dealers/${id}`);
      if (wantedId.current === id) setDetail(data);
    } catch (ex) {
      if (wantedId.current === id) setError(problem(ex, 'Could not open this application.'));
    }
  }
  function open(id) {
    if (!openId) listTop.current = panel.current.closest('.admin-content').scrollTop;
    wantedId.current = id;
    setOpenId(id); setDetail(null); setError(''); setMessage(null);
    if (id) fetchDetail(id);
  }
  // Start at the top of the dealer. On phones, going back returns to the same place in the list.
  useLayoutEffect(() => {
    panel.current.scrollTop = 0;
    if (window.matchMedia('(max-width: 1023px)').matches) panel.current.closest('.admin-content').scrollTop = openId ? 0 : listTop.current;
  }, [openId]);

  async function decide(action, reason = '') {
    const { id } = detail.dealer;
    setBusy(true); setError(''); setMessage(null);
    try {
      const { data } = await api.post(`/admin/dealers/${id}/${action}`, { reason });
      const done = action === 'approve' ? 'Dealer approved' : 'Application rejected';
      if (wantedId.current === id) setMessage(data.notification_warning
        ? { warn: true, text: `${done}, but a WhatsApp or email message to the dealer did not go through. Please call them.` }
        : { text: `${done}. The dealer has been told.` });
      await Promise.all([load(), fetchDetail(id)]);
    } catch (ex) {
      if (wantedId.current === id) setError(problem(ex, 'Could not save your decision. Please try again.'));
    } finally { setBusy(false); }
  }

  const ready = list?.status === status;
  const words = search.trim().toLowerCase();
  const shown = ready ? list.dealers.filter((d) => [d.firm_name, d.name, d.phone, d.gst, d.taluk, d.district].join(' ').toLowerCase().includes(words)) : [];

  return (
    <div className={`dl-page ${openId ? 'has-open' : ''}`}>
      <header className="dl-head">
        <div>
          <h1>Dealers</h1>
          <p className="dl-soft">Check shops that want to buy from AV Agro Distribution, then approve or reject them.</p>
        </div>
      </header>

      <div className="dl-tools">
        <div className="dl-tabs" role="group" aria-label="Show dealers">
          {TABS.map(([value, label]) => (
            <button type="button" key={value} aria-pressed={status === value} onClick={() => { if (value !== status) { setStatus(value); open(null); } }}>
              {label}{list && <span className={value === 'pending' && list.counts.pending ? 'due' : ''}>{list.counts[value]}</span>}
            </button>
          ))}
        </div>
        <input type="search" className="dl-search" aria-label="Search dealers" placeholder="Search name, mobile, GST or place" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {listError && <p role="alert" className="dl-note bad">{listError} <button type="button" className="dl-link" onClick={load}>Try again</button></p>}

      <div className="dl-grid">
        <section className="dl-list" aria-label="Dealer list">
          {!ready ? !listError && <p className="dl-empty">Loading dealers…</p>
            : !shown.length ? <p className="dl-empty">{words ? 'No dealer matches your search.' : EMPTY[status]}</p>
            : <ul>{shown.map((d) => (
              <li key={d.id}>
                <button type="button" className="dl-row" aria-current={openId === d.id || undefined} onClick={() => open(d.id)}>
                  <span className="dl-row-top"><strong>{d.firm_name}</strong><span className="dl-soft">{day(d.created_at)}</span></span>
                  <span>{d.name} · {d.phone}</span>
                  <span className="dl-row-top"><span className="dl-soft">{d.taluk}, {d.district}</span>{(status === 'all' || !!d.blocked) && <StatusTag dealer={d} />}</span>
                </button>
              </li>
            ))}</ul>}
        </section>

        <section className="dl-detail" aria-label="Dealer details" ref={panel}>
          {detail ? <Application key={detail.dealer.id} detail={detail} busy={busy} error={error} message={message} onError={setError} onDecide={decide} onClose={() => open(null)} />
            : openId ? <>
              <button type="button" className="dl-back" onClick={() => open(null)}>← All dealers</button>
              {error ? <p role="alert" className="dl-note bad">{error} <button type="button" className="dl-link" onClick={() => open(openId)}>Try again</button></p> : <p className="dl-empty">Opening application…</p>}
            </>
            : <div className="dl-empty"><h2>Choose a dealer</h2><p>Their details and documents will open here. Approved dealers can see your published products and dealer prices.</p></div>}
        </section>
      </div>
    </div>
  );
}
