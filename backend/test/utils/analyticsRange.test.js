// Date columns and sums behind the admin Analytics page.
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../helpers/app.js';
import { buildRange, dayNumber, dayStart, sumIntoRange } from '../../src/utils/analyticsRange.js';

const now = new Date('2027-01-01T06:00:00Z'); // 11:30 in India
const iso = (day) => new Date(day * 86400000).toISOString().slice(0, 10);

describe('analytics ranges', () => {
  it('counts days in Indian time', () => {
    expect(iso(dayNumber(new Date('2026-12-31T18:29:00Z')))).toBe('2026-12-31');
    expect(iso(dayNumber(new Date('2026-12-31T18:30:00Z')))).toBe('2027-01-01');
    expect(new Date(dayStart(dayNumber(now)) * 1000).toISOString()).toBe('2026-12-31T18:30:00.000Z');
  });

  it.each([['7d', 7, 7, '2026-12-26'], ['30d', 30, 30, '2026-12-03'], ['90d', 13, 91, '2026-10-03'], ['12m', 12, 335, '2026-02-01']])(
    '%s has unbroken columns ending today', (name, count, days, first) => {
      const r = buildRange(name, now);
      expect(r.buckets).toHaveLength(count);
      expect(r.days).toBe(days);
      expect(iso(r.start)).toBe(first);
      expect(iso(r.buckets.at(-1).to)).toBe('2027-01-01');
      r.buckets.slice(1).forEach((b, i) => expect(b.from).toBe(r.buckets[i].to + 1));
      expect(r.start - r.prevStart).toBe(days);
    }
  );

  it('splits rows between this period and the one before', () => {
    const r = buildRange('7d', now);
    const today = dayNumber(now);
    const out = sumIntoRange(r, [
      { day: today, n: '2' }, { day: r.start, n: '5.50' }, { day: r.start - 1, n: 9 }, { day: today + 1, n: 100 },
    ], ['n']);
    expect(out.totals.n).toBe(7.5);
    expect(out.previous.n).toBe(9);
    expect(out.columns[0]).toEqual({ from: '2026-12-26', to: '2026-12-26', n: 5.5 });
    expect(out.columns.at(-1).n).toBe(2);
  });
});

describe('GET /api/admin/analytics', () => {
  it('is closed without an admin login', async () => {
    expect((await request(app).get('/api/admin/analytics')).status).toBe(401);
  });
});
