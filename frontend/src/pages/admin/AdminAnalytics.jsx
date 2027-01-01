// src/pages/admin/AdminAnalytics.jsx
// Money, messages and ebook sales for a chosen period. All numbers come ready
// added up from GET /api/admin/analytics; this page only draws them.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { api } from '../../lib/api.js';
import { useAdminAuth } from '../../contexts/AdminAuthContext.jsx';
import './AdminAnalytics.css';

const RANGES = [
  { key: '7d',  label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: '90d', label: '3 months' },
  { key: '12m', label: '12 months' },
];

// One colour per thing, the same wherever it appears (checked for colour-blind readers).
const QUOTATIONS = { key: 'quotation_revenue', name: 'Quotations', color: '#2e8b45' };
const EBOOKS     = { key: 'ebook_revenue', name: 'Ebooks', color: '#3b6fc4' };
const COPIES     = { key: 'ebook_copies', name: 'Copies sold', color: '#3b6fc4' };
const FARMERS    = { key: 'farmer_messages', name: 'From farmers', color: '#bf7a10' };
const REPLIES    = { key: 'replies', name: 'Your replies', color: '#7d5bbe' };

const number = (n) => Number(n || 0).toLocaleString('en-IN');
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const plural = (n, one, many) => `${number(n)} ${Number(n) === 1 ? one : many}`;
const shortNumber = (n) => {
  if (n >= 100000) return `${+(n / 100000).toFixed(1)}L`;
  if (n >= 10000) return `${+(n / 1000).toFixed(1)}K`;
  return number(n);
};

const day = (iso, options) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', ...options });
const tickLabel = (from, unit) => day(from, unit === 'month' ? { month: 'short' } : { day: 'numeric', month: 'short' });
const fullLabel = (c, unit) => {
  if (unit === 'month') return day(c.from, { month: 'long', year: 'numeric' });
  if (unit === 'week') return `${day(c.from, { day: 'numeric', month: 'short' })} to ${day(c.to, { day: 'numeric', month: 'short' })}`;
  return day(c.from, { weekday: 'short', day: 'numeric', month: 'short' });
};
const PER = { day: 'each day', week: 'each week', month: 'each month' };

/* ── one number ── */
function Tile({ label, value, before, hint, link }) {
  return (
    <div className="an-tile">
      <div className="an-tile-label">{label}</div>
      <div className="an-tile-value">{value}</div>
      <div className="an-tile-hint">{hint ?? `Period before: ${before}`}</div>
      {link && <Link className="an-tile-link" to={link.to}>{link.text}</Link>}
    </div>
  );
}

function ChartTip({ active, payload, series, format, unit }) {
  const row = active && payload?.[0]?.payload;
  if (!row) return null;
  const total = series.reduce((sum, s) => sum + row[s.key], 0);
  return (
    <div className="an-tip">
      <div className="an-tip-date">{fullLabel(row, unit)}</div>
      {series.map((s) => (
        <div key={s.key} className="an-tip-row"><i style={{ background: s.color }} />{s.name}<b>{format(row[s.key])}</b></div>
      ))}
      {series.length > 1 && <div className="an-tip-row total">Total<b>{format(total)}</b></div>}
    </div>
  );
}

/** One piece of a column: rounded only at the very top, with a small gap between stacked pieces. */
function columnShape(series, index) {
  return function Column({ x, y, width, height, payload }) {
    if (!(height > 0)) return null;
    const covered = series.slice(index + 1).some((s) => payload[s.key] > 0);
    const top = covered ? y + Math.min(2, height / 2) : y;
    const h = y + height - top;
    const r = covered ? 0 : Math.min(4, h, width / 2);
    return <path fill={series[index].color} d={`M${x},${top + h}V${top + r}Q${x},${top} ${x + r},${top}H${x + width - r}Q${x + width},${top} ${x + width},${top + r}V${top + h}Z`} />;
  };
}

/* ── column chart with legend, hover box and a table with the same numbers ── */
function ColumnChart({ title, note, series, columns, unit, format = number, tick = shortNumber, empty, children }) {
  const hasData = columns.some((c) => series.some((s) => c[s.key] > 0));
  return (
    <section className="an-card">
      <header className="an-card-head">
        <div>
          <h3>{title}</h3>
          <p>{note}</p>
        </div>
        {series.length > 1 && (
          <ul className="an-legend">
            {series.map((s) => <li key={s.key}><i style={{ background: s.color }} />{s.name}</li>)}
          </ul>
        )}
      </header>
      {hasData ? (
        <>
          <div className="an-plot">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={columns} margin={{ top: 8, right: 18, bottom: 0, left: 0 }} maxBarSize={24} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="#e8eee4" />
                <XAxis
                  dataKey="from" tickFormatter={(from) => tickLabel(from, unit)}
                  tick={{ fontSize: 12, fill: '#5c6f60' }} tickLine={false} axisLine={{ stroke: '#cfdac9' }}
                  tickMargin={8} minTickGap={6} interval="equidistantPreserveStart"
                />
                <YAxis
                  allowDecimals={false} width={58} tickFormatter={tick}
                  tick={{ fontSize: 12, fill: '#5c6f60' }} tickLine={false} axisLine={false}
                />
                <Tooltip cursor={{ fill: 'rgba(44, 106, 64, .07)' }} isAnimationActive={false}
                  content={<ChartTip series={series} format={format} unit={unit} />} />
                {series.map((s, i) => (
                  <Bar key={s.key} dataKey={s.key} name={s.name} stackId="all" fill={s.color}
                    shape={columnShape(series, i)} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="an-details">
            <summary>Show as a table</summary>
            <div className="an-table-wrap">
              <table>
                <thead><tr><th>Date</th>{series.map((s) => <th key={s.key}>{s.name}</th>)}</tr></thead>
                <tbody>
                  {columns.map((c) => (
                    <tr key={c.from}><td>{fullLabel(c, unit)}</td>{series.map((s) => <td key={s.key}>{format(c[s.key])}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : <div className="an-empty">{empty}</div>}
      {children}
    </section>
  );
}

/* ── how payments ended ── */
const RESULTS = [
  { key: 'success', label: 'Paid', icon: '✓' },
  { key: 'pending', label: 'Not finished', icon: '…' },
  { key: 'failed',  label: 'Failed', icon: '✕' },
];
function PaymentResults({ payments }) {
  const all = RESULTS.reduce((sum, r) => sum + payments[r.key].count, 0);
  return (
    <section className="an-card">
      <header className="an-card-head">
        <div>
          <h3>Payment results</h3>
          <p>{all ? `What happened to ${plural(all, 'payment', 'payments')} farmers started` : 'Paid, not finished and failed payments'}</p>
        </div>
      </header>
      {all ? (
        <ul className="an-results">
          {RESULTS.map((r) => {
            const { count, amount } = payments[r.key];
            return (
              <li key={r.key} className={r.key}>
                <span className="an-result-icon" aria-hidden="true">{r.icon}</span>
                <div className="an-result-main">
                  <div className="an-result-line"><span>{r.label}</span><b>{number(count)}</b></div>
                  <div className="an-track"><i style={{ width: `${(count / all) * 100}%` }} /></div>
                  <div className="an-result-amount">{rupees(amount)}</div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <div className="an-empty">No payments in this period.</div>}
    </section>
  );
}

/* ── which books sell ── */
function BookSales({ books }) {
  const max = Math.max(1, ...books.map((b) => b.copies));
  return (
    <section className="an-card">
      <header className="an-card-head">
        <div>
          <h3>Best selling ebooks</h3>
          <p>Copies sold and income for each book</p>
        </div>
      </header>
      {books.length ? (
        <ol className="an-books">
          {books.map((b) => (
            <li key={b.id}>
              <div className="an-book-line">
                <span className="an-book-name">{b.crop}</span>
                <b>{plural(b.copies, 'copy', 'copies')}</b>
              </div>
              <div className="an-track"><i style={{ width: `${(b.copies / max) * 100}%` }} /></div>
              <div className="an-book-sub"><span>{b.title}</span><span>{rupees(b.revenue)}</span></div>
            </li>
          ))}
        </ol>
      ) : <div className="an-empty">No ebooks are on sale yet. Books appear here once they are published.</div>}
    </section>
  );
}

/* ── page ── */
export default function AdminAnalytics() {
  const { hasPermission } = useAdminAuth();
  const [range, setRange] = useState('90d');
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | error
  const latest = useRef(0);

  const load = useCallback(async (key) => {
    const mine = ++latest.current;
    setState('loading');
    try {
      const res = await api.get(`/admin/analytics?range=${key}`, { withCredentials: true });
      if (mine !== latest.current) return;
      const a = res.data.analytics;
      a.columns = a.columns.map((c) => ({ ...c, quotation_revenue: c.revenue - c.ebook_revenue }));
      setData(a);
      setState('ready');
    } catch (err) {
      if (mine !== latest.current) return;
      console.error('Analytics load error', err);
      setState('error');
    }
  }, []);

  useEffect(() => {
    load(range);
    return () => { latest.current++; };
  }, [range, load]);

  const t = data?.totals;
  const before = data?.previous;

  return (
    <div className="admin-page an-page" data-admin-page="analytics">
      <header className="an-head">
        <div>
          <h1>Analytics</h1>
          <p>Your money, messages and ebook sales</p>
        </div>
        <div className="an-ranges" role="group" aria-label="Period">
          {RANGES.map((r) => (
            <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => setRange(r.key)}>{r.label}</button>
          ))}
        </div>
      </header>

      {state === 'error' && (
        <div className="an-error" role="alert">
          The numbers could not be loaded.
          <button type="button" onClick={() => load(range)}>Try again</button>
        </div>
      )}

      {!data && state === 'loading' && <div className="an-loading" role="status">Loading your numbers…</div>}

      {data && state !== 'error' && (
        <div className={`an-content${state === 'loading' ? ' busy' : ''}`} aria-busy={state === 'loading'}>
          <div className="an-tiles">
            <Tile label="Money received" value={rupees(t.revenue)} before={rupees(before.revenue)} />
            <Tile label="Payments completed" value={number(t.paid)} before={number(before.paid)} />
            <Tile label="Farmers who messaged" value={number(t.active_farmers)} before={number(before.active_farmers)} />
            <Tile label="New farmers joined" value={number(t.new_farmers)} before={number(before.new_farmers)} />
          </div>

          <div className="an-row">
            <ColumnChart title="Money received over time" note={`Completed payments ${PER[data.unit]}`} series={[QUOTATIONS, EBOOKS]}
              columns={data.columns} unit={data.unit} format={rupees} tick={(n) => `₹${shortNumber(n)}`}
              empty="No money received in this period." />
            <PaymentResults payments={data.payments} />
          </div>

          <ColumnChart title="Messages over time" note={`${plural(t.farmer_messages, 'message', 'messages')} from farmers and ${plural(t.replies, 'reply', 'replies')} from you, ${PER[data.unit]}`}
            series={[FARMERS, REPLIES]} columns={data.columns} unit={data.unit} empty="No messages in this period." />

          <div className="an-section">
            <h2>Ebooks</h2>
            <p>Sales made on the website. Copies you sold before that are not counted here.</p>
          </div>
          <div className="an-tiles three">
            <Tile label="Copies sold" value={number(t.ebook_copies)} before={number(before.ebook_copies)} />
            <Tile label="Ebook income" value={rupees(t.ebook_revenue)} before={rupees(before.ebook_revenue)} />
            <Tile label="Bought but not downloaded" value={number(data.ebooks.not_downloaded)}
              hint={data.ebooks.not_downloaded ? 'These buyers may need help' : t.ebook_copies ? 'Every buyer has their book' : 'No sales in this period'}
              link={data.ebooks.not_downloaded && hasPermission('payments') ? { to: '/admin/ebooks?show=not_downloaded', text: 'See who' } : null} />
          </div>
          <div className="an-row">
            <ColumnChart title="Copies sold over time" note={`Ebooks bought ${PER[data.unit]}`} series={[COPIES]}
              columns={data.columns} unit={data.unit} empty="No ebooks sold in this period." />
            <BookSales books={data.ebooks.books} />
          </div>
        </div>
      )}
    </div>
  );
}
