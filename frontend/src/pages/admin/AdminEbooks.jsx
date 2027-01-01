// src/pages/admin/AdminEbooks.jsx
// Who bought which ebook, plus the catalogue: PDFs, prices and sale status.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import toast from '../../lib/toast.js';
import { useAdminAuth } from '../../contexts/AdminAuthContext.jsx';
import { coverSrc, rupees } from '../../lib/ebooks.js';
import './AdminEbooks.css';

const STATUS_LABELS = { coming_soon: 'Coming soon', published: 'On sale', hidden: 'Hidden' };
const ORDER_LABELS = { paid: 'Paid', pending: 'Pending', failed: 'Failed' };
// What the admin can list. The first three are paid orders, split by whether the farmer got the PDF.
const VIEWS = {
  bought: { label: 'Bought', status: 'paid' },
  downloaded: { label: 'Downloaded', status: 'paid', downloaded: 'yes' },
  not_downloaded: { label: 'Not downloaded yet', status: 'paid', downloaded: 'no' },
  pending: { label: 'Payment pending', status: 'pending' },
  failed: { label: 'Payment failed', status: 'failed' },
};
const ORDER_TONES = { paid: 'success', pending: 'warn', failed: 'danger' };
const PAGE_SIZE = 50;
const MAX_UPLOAD = 45 * 1024 * 1024; // the server accepts 50 MB per save, for all files together
const PDFS = [['pdf_kn', 'Kannada', 'pdf_kn_name'], ['pdf', 'English', 'pdf_name']];
const dateTime = (v) => (v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const message = (err, fallback) => err?.response?.data?.message || fallback;

function Download({ order }) {
  if (order.status !== 'paid') return <span className="muted">—</span>;
  if (!order.download_count) return <span className="badge warn">Not downloaded yet</span>;
  return (
    <>
      <span className="badge success">Downloaded{order.download_count > 1 ? ` ${order.download_count} times` : ''}</span>
      {order.last_download_at && <small className="muted">Last: {dateTime(order.last_download_at)}</small>}
    </>
  );
}

function Buyers({ books }) {
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({ view: VIEWS[params.get('show')] ? params.get('show') : 'bought', ebook_id: '', q: '', page: 1 });
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setError('');
    const { view, ...rest } = filters;
    const { status, downloaded } = VIEWS[view];
    api.get('/ebooks/admin/buyers', { params: { ...rest, status, downloaded, limit: PAGE_SIZE } })
      .then((r) => { if (current) setData(r.data); })
      .catch((err) => { if (current) setError(message(err, 'Could not load buyers.')); });
    return () => { current = false; };
  }, [filters]);

  const change = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));
  const counts = data && { bought: data.bought, downloaded: data.downloaded, not_downloaded: data.bought - data.downloaded };
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <section aria-labelledby="ebook-buyers-title">
      <h2 id="ebook-buyers-title">Who bought what</h2>
      <form className="admin-ebooks-filters" onSubmit={(e) => { e.preventDefault(); change({ q: search.trim() }); }}>
        {Object.entries(VIEWS).map(([value, { label }]) => (
          <button type="button" key={value} className={`chip ${filters.view === value ? 'active' : ''}`}
            aria-pressed={filters.view === value} onClick={() => change({ view: value })}>{label}{counts?.[value] != null && ` (${counts[value]})`}</button>
        ))}
        <select aria-label="Ebook" value={filters.ebook_id} onChange={(e) => change({ ebook_id: e.target.value })}>
          <option value="">All ebooks</option>
          {books.map((b) => <option key={b.id} value={b.id}>{b.crop} – {b.title}</option>)}
        </select>
        <input type="search" aria-label="Search buyers" placeholder="Name, mobile or transaction ID"
          value={search} onChange={(e) => { setSearch(e.target.value); if (!e.target.value) change({ q: '' }); }} />
        <button className="btn ghost" type="submit">Search</button>
      </form>

      {error ? <p role="alert">{error}</p> : !data ? <div className="loading">Loading buyers…</div> : (
        <>
          <p className="muted">{data.total} {data.total === 1 ? 'order' : 'orders'} · {rupees(data.revenue)} received</p>
          {data.rows.length === 0 ? (
            <div className="admin-empty"><div className="title">No orders found</div></div>
          ) : (
            <div className="table-responsive">
              <table className="admin-table stack-table">
                <thead><tr><th>Farmer</th><th>Mobile</th><th>Ebook</th><th>Amount</th><th>Payment</th><th>Date</th><th>Download</th><th>Txn ID</th></tr></thead>
                <tbody>
                  {data.rows.map((o) => (
                    <tr key={o.id}>
                      <td><strong>{o.farmer_name || '—'}</strong></td>
                      <td data-label="Mobile">{o.mobile}</td>
                      <td data-label="Ebook" className="wide">{o.crop} – {o.title}</td>
                      <td data-label="Amount">{rupees(o.amount)}</td>
                      <td data-label="Payment"><span className={`badge ${ORDER_TONES[o.status]}`}>{ORDER_LABELS[o.status]}</span></td>
                      <td data-label="Date">{dateTime(o.paid_at || o.created_at)}</td>
                      <td data-label="Download" className="wide"><Download order={o} /></td>
                      <td data-label="Txn ID" className="muted wide">{o.txn_id || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pages > 1 && (
            <div className="admin-ebooks-filters">
              <button className="btn ghost" disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>Previous</button>
              <span>Page {filters.page} of {pages}</span>
              <button className="btn ghost" disabled={filters.page >= pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>Next</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function EbookForm({ book, onDone, onCancel }) {
  const [form, setForm] = useState({
    crop: book.crop || '', title: book.title || '', subtitle: book.subtitle || '',
    price: book.price || '', status: book.status || 'coming_soon',
  });
  const [files, setFiles] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const top = useRef(null);
  useEffect(() => { top.current.scrollIntoView({ block: 'start' }); }, []);
  const field = (name) => ({ value: form[name], onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })) });
  const file = (name) => (e) => setFiles((f) => ({ ...f, [name]: e.target.files[0] }));

  async function save(e) {
    e.preventDefault();
    if (Object.values(files).reduce((sum, f) => sum + (f?.size || 0), 0) > MAX_UPLOAD) {
      setError('These files are more than 45 MB together. Save one PDF first, then edit the ebook and add the other.');
      return;
    }
    setSaving(true);
    setError('');
    const body = new FormData();
    Object.entries({ ...form, price: form.price || 0 }).forEach(([k, v]) => body.append(k, v));
    Object.entries(files).forEach(([k, v]) => v && body.append(k, v));
    try {
      await api({
        method: book.id ? 'put' : 'post', url: `/ebooks/admin${book.id ? `/${book.id}` : ''}`, data: body,
        headers: { 'Content-Type': 'multipart/form-data' }, timeout: 300000,
      });
      toast.success('Ebook saved.');
      onDone();
    } catch (err) {
      setError(message(err, 'Could not save the ebook.'));
      setSaving(false);
    }
  }

  return (
    <form ref={top} className="admin-ebook-form" onSubmit={save}>
      <h3>{book.id ? `Edit ${book.crop}` : 'Add ebook'}</h3>
      <label>Crop<input required maxLength="120" {...field('crop')} /></label>
      <label>Title<input required maxLength="180" {...field('title')} /></label>
      <label>Subtitle<input maxLength="255" {...field('subtitle')} /></label>
      <label>Price (₹)<input type="number" min="0" step="0.01" inputMode="decimal" {...field('price')} /></label>
      <label>Status<select {...field('status')}>
        {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select></label>
      {PDFS.map(([name, language, current]) => (
        <label key={name}>{language} PDF, without a password (up to 45 MB)
          <input type="file" accept="application/pdf" onChange={file(name)} />
          <span className="muted">{book[current] ? `Current: ${book[current]}. A new file replaces it for past buyers too.` : `Not uploaded. Farmers will see “Not available in ${language}”.`}</span>
        </label>
      ))}
      <label>Cover image
        <input type="file" accept="image/jpeg,image/png,image/webp" required={!book.cover} onChange={file('cover')} />
      </label>
      {error && <p role="alert" className="admin-ebook-error">{error}</p>}
      <div className="admin-ebooks-filters">
        <button className="btn" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save ebook'}</button>
        <button className="btn ghost" type="button" disabled={saving} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function AdminEbooks() {
  const { hasPermission } = useAdminAuth();
  const canEdit = hasPermission('ebooks');
  const [books, setBooks] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/ebooks/admin');
      setBooks(data.ebooks);
    } catch (err) {
      toast.error(message(err, 'Could not load ebooks.'));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="admin-page admin-ebooks" data-admin-page="ebooks">
      <div className="admin-page-head">
        <div>
          <h1>Ebooks</h1>
          <p className="muted">Sales, prices and PDFs.</p>
        </div>
        {canEdit && !editing && <button className="btn" onClick={() => setEditing({})}>Add ebook</button>}
      </div>

      {editing && <EbookForm key={editing.id || 'new'} book={editing} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); load(); }} />}

      <section aria-label="Ebook catalogue" className="admin-ebook-cards">
        {books.map((b) => (
          <article key={b.id}>
            <img src={coverSrc(b.cover)} alt="" width="56" height="71" />
            <div>
              <strong>{b.crop} – {b.title}</strong>
              <span>{b.price ? rupees(b.price) : 'No price'} · {STATUS_LABELS[b.status]}</span>
              {PDFS.map(([name, language, current]) => <span key={name} className="muted">{language}: {b[current] || 'Not uploaded'}</span>)}
            </div>
            {canEdit && <button className="btn ghost" aria-label={`Edit ${b.crop}`} onClick={() => setEditing(b)}>Edit</button>}
          </article>
        ))}
      </section>

      <Buyers books={books} />
    </div>
  );
}
