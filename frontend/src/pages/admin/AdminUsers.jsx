// src/pages/admin/AdminUsers.jsx
// Farmers: everyone who ever logged in, with their details, ebook payments and block button.

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { rupees } from '../../lib/ebooks.js';
import toast from '../../lib/toast.js';
import { useAdminAuth } from '../../contexts/AdminAuthContext.jsx';

const PAGE_SIZE = 50;
const SHOW = {
  all: 'All',
  pending: 'Payment not finished',
  failed: 'Payment failed',
  bought: 'Bought an ebook',
  not_downloaded: 'Not downloaded yet',
  no_order: 'Only logged in',
  blocked: 'Blocked',
};
const day = (v) => new Date(v).toLocaleDateString('en-IN', { dateStyle: 'medium' });
const place = (f) => [f.village, f.taluk, f.district].filter(Boolean).join(', ');

/** What happened with this farmer's ebooks, counted once per ebook. */
function EbookBadges({ farmer: f }) {
  if (!f.bought && !f.pending && !f.failed) return <span className="muted">No order yet</span>;
  return (
    <span className="farmer-badges">
      {f.pending > 0 && <span className="badge warn">{f.pending} payment not finished</span>}
      {f.failed > 0 && <span className="badge danger">{f.failed} payment failed</span>}
      {f.bought > 0 && (
        <span className={`badge ${f.not_downloaded ? 'warn' : 'success'}`}>
          {f.bought} bought · {!f.not_downloaded ? 'downloaded' : f.not_downloaded === f.bought ? 'not downloaded' : `${f.not_downloaded} not downloaded`}
        </span>
      )}
    </span>
  );
}

function orderBadge(o) {
  if (o.status === 'pending') return ['warn', 'Payment not finished'];
  if (o.status === 'failed') return ['danger', 'Payment failed'];
  return o.download_count ? ['success', 'Paid, downloaded'] : ['warn', 'Paid, not downloaded'];
}

/** Every ebook this farmer tried to buy, inside the details window. */
function FarmerEbooks({ mobile }) {
  const [orders, setOrders] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    api.get('/ebooks/admin/buyers', { params: { status: 'all', q: mobile, limit: 50 } })
      .then((r) => { if (!cancelled) setOrders(r.data.rows); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [mobile]);
  return (
    <div className="user-ebooks">
      <strong>Ebook orders</strong>
      {failed ? <p className="muted">Could not load the ebooks.</p> : !orders ? <p className="muted">Loading…</p> : orders.map((o) => {
        const [tone, label] = orderBadge(o);
        return (
          <div key={o.id} className="user-ebook">
            <span>{o.crop} – {o.title}<small className="muted">{rupees(o.amount)} · {day(o.paid_at || o.created_at)}</small></span>
            <span className={`badge ${tone}`}>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ── farmer detail modal ── */
function FarmerModal({ farmer, onClose }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.get('/farmers/profile/admin', { params: { mobile: farmer.mobile } })
      .then((r) => { if (!cancelled) setProfile(r.data?.profile || null); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [farmer.mobile]);

  const p = profile || {};
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-body" onClick={(e)=>e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <h3 style={{ margin:'0 0 16px', fontSize:16, fontWeight:700, color:'var(--ink)' }}>👤 {farmer.name || 'Farmer'}</h3>
        {loading ? <div style={{ color:'var(--muted)' }}>Loading profile…</div> : (
          <div style={{ display:'grid', gap:10, fontSize:14, color:'var(--ink-soft)' }}>
            <div><strong>Mobile:</strong> <a href={`tel:+91${farmer.mobile}`}>{farmer.mobile}</a></div>
            {p.whatsapp && <div><strong>WhatsApp:</strong> {p.whatsapp}</div>}
            {p.village && <div><strong>Village:</strong> {p.village}</div>}
            {p.taluk && <div><strong>Taluk:</strong> {p.taluk}</div>}
            {p.district && <div><strong>District:</strong> {p.district}</div>}
            {p.pincode && <div><strong>Pincode:</strong> {p.pincode}</div>}
            {p.land_size && <div><strong>Land Size:</strong> {p.land_size}</div>}
            {p.crops_text && <div><strong>Crops:</strong> {p.crops_text}</div>}
            {!p.village && <div className="muted">This farmer has not filled in their details yet.</div>}
            <div><strong>Joined:</strong> {day(farmer.joined_at)}</div>
            <div><strong>Status:</strong> {farmer.blocked ? <span className="badge danger">Blocked</span> : <span className="badge success">Active</span>}</div>
            {farmer.bought + farmer.pending + farmer.failed > 0 && <FarmerEbooks mobile={farmer.mobile} />}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── page ── */
export default function AdminUsers() {
  const navigate = useNavigate();
  const { hasPermission } = useAdminAuth();
  const [filters, setFilters] = useState({ show: 'all', q: '', page: 1 });
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [opened, setOpened] = useState(null);
  const [blocking, setBlocking] = useState(null);

  useEffect(() => {
    const q = search.trim();
    const t = setTimeout(() => setFilters((f) => (f.q === q ? f : { ...f, q, page: 1 })), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let current = true;
    setError('');
    api.get('/admin/farmers', { params: { ...filters, limit: PAGE_SIZE } })
      .then((r) => { if (current) setData(r.data); })
      .catch((err) => { if (current) setError(err?.response?.data?.message || 'Could not load the farmers.'); });
    return () => { current = false; };
  }, [filters]);

  async function toggleBlock(farmer) {
    if (blocking) return;
    setBlocking(farmer.id);
    try {
      const blocked = !farmer.blocked;
      await api.patch(`/admin/farmers/${farmer.id}/block`, { blocked });
      setData((d) => ({
        ...d,
        rows: d.rows.map((r) => (r.id === farmer.id ? { ...r, blocked } : r)),
        counts: { ...d.counts, blocked: d.counts.blocked + (blocked ? 1 : -1) },
      }));
      toast.success(blocked ? 'Farmer blocked' : 'Farmer unblocked');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update');
    } finally {
      setBlocking(null);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const turn = (by) => setFilters((f) => ({ ...f, page: f.page + by }));

  return (
    <div className="admin-page" data-admin-page="users">
      <div className="admin-page-head">
        <h1>Farmers</h1>
        <p className="muted">Everyone who logged in on the website or the app, even if they never wrote or their payment did not go through.</p>
      </div>

      <div className="search" style={{ maxWidth: 360, marginBottom: 16 }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search farmers"
          placeholder="Name, mobile or village"
        />
      </div>

      <div className="chip-row" role="group" aria-label="Show">
        {Object.entries(SHOW).map(([value, label]) => (
          <button type="button" key={value} className={`chip ${filters.show === value ? 'active' : ''}`}
            aria-pressed={filters.show === value} onClick={() => setFilters((f) => ({ ...f, show: value, page: 1 }))}>
            {label}{data && ` (${data.counts[value]})`}
          </button>
        ))}
      </div>

      {error ? <p role="alert">{error}</p> : !data ? (
        <div className="loading">Loading farmers…</div>
      ) : data.rows.length === 0 ? (
        <div className="admin-empty"><div className="title">No farmers found</div></div>
      ) : (
        <div className="table-responsive">
          <table className="admin-table stack-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Mobile</th>
                <th>Place</th>
                <th>Joined</th>
                <th>Ebooks</th>
                <th className="cell-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((f) => (
                <tr key={f.id}>
                  <td>
                    <strong>{f.name || 'No name yet'}</strong>
                    {f.blocked && <span className="badge danger" style={{ marginLeft: 8 }}>Blocked</span>}
                  </td>
                  <td data-label="Mobile"><a href={`tel:+91${f.mobile}`}>{f.mobile}</a></td>
                  <td data-label="Place" className="wide">{place(f) || <span className="muted">Not filled in</span>}</td>
                  <td data-label="Joined">{day(f.joined_at)}</td>
                  <td data-label="Ebooks" className="wide"><EbookBadges farmer={f} /></td>
                  <td className="cell-actions wide">
                    <button className="btn ghost tiny" onClick={() => setOpened(f)}>View</button>
                    {f.chat_id && hasPermission('chats') && (
                      <button className="btn ghost tiny" onClick={() => navigate('/admin/inbox', { state: { chat: { id: f.chat_id, user_id: f.id, mobile: f.mobile, name: f.name, blocked: f.blocked } } })}>Chat</button>
                    )}
                    <button
                      className={`btn tiny ${f.blocked ? 'success' : 'danger'}`}
                      onClick={() => toggleBlock(f)}
                      disabled={blocking === f.id}
                    >
                      {blocking === f.id ? '…' : (f.blocked ? 'Unblock' : 'Block')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && !error && (
        <div className="chip-row" style={{ alignItems: 'center', marginTop: 16 }}>
          <button className="btn ghost" disabled={filters.page <= 1} onClick={() => turn(-1)}>Previous</button>
          <span>Page {filters.page} of {pages}</span>
          <button className="btn ghost" disabled={filters.page >= pages} onClick={() => turn(1)}>Next</button>
        </div>
      )}

      {opened && <FarmerModal farmer={opened} onClose={() => setOpened(null)} />}
    </div>
  );
}
