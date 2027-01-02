import { afterEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { pool } from '../../src/config/db.js';
import adminRoutes from '../../src/routes/admin.js';

function app(role) {
  const server = express();
  server.use((req, _res, next) => {
    req.session = role ? { admin: true, adminEmail: 'a@example.test', adminRole: role } : {};
    next();
  });
  server.use('/admin', adminRoutes);
  return server;
}
const counts = { all: '3', bought: '1', not_downloaded: '1', pending: '1', failed: '0', no_order: '1', blocked: '0' };
const farmer = { id: 7, name: null, mobile: '9000000001', blocked: 0, bought: '0', not_downloaded: '0', pending: '1', failed: '0', chat_id: null };
const answer = () => vi.spyOn(pool, 'query').mockImplementation(async (sql) => {
  if (sql.includes('AS no_order')) return [[counts]];
  if (sql.includes('AS joined_at')) return [[farmer]];
  return [[]];
});
const asked = (spy, words) => spy.mock.calls.find(([sql]) => sql.includes(words));
afterEach(() => vi.restoreAllMocks());

describe('GET /admin/farmers', () => {
  it.each([undefined, 'support', 'finance'])('is closed for role %s', async (role) => {
    const spy = answer();
    expect([401, 403]).toContain((await request(app(role)).get('/admin/farmers')).status);
    expect(asked(spy, 'AS joined_at')).toBeUndefined();
  });

  it('lists a farmer who has no messages and no finished payment', async () => {
    const spy = answer();
    const res = await request(app('manager')).get('/admin/farmers');
    expect(res.status).toBe(200);
    expect(res.body.rows[0]).toMatchObject({ id: 7, pending: 1, bought: 0, blocked: false, chat_id: null });
    expect(res.body).toMatchObject({ total: 3, counts: { all: 3, no_order: 1 } });
    expect(asked(spy, 'AS joined_at')[0]).not.toContain('e.pending > 0');
  });

  it('filters by payment, keeps every count, and binds the search words', async () => {
    const spy = answer();
    const res = await request(app('manager')).get('/admin/farmers').query({ show: 'pending', q: "100%' OR 1=1", page: 2 });
    expect(res.body.total).toBe(1);
    const [countSql] = asked(spy, 'AS no_order');
    const [sql, params] = asked(spy, 'AS joined_at');
    expect(countSql).not.toContain('AND e.pending > 0');
    expect(sql).toContain('AND e.pending > 0');
    expect(sql).not.toContain('OR 1=1');
    expect(params).toEqual([...Array(4).fill("%100\\%' OR 1=1%"), 50, 50]);
  });

  it('ignores a filter it does not know', async () => {
    const spy = answer();
    const res = await request(app('manager')).get('/admin/farmers').query({ show: 'constructor; DROP TABLE users' });
    expect(res.body.total).toBe(3);
    expect(asked(spy, 'AS joined_at')[0]).not.toContain('DROP');
  });
});
