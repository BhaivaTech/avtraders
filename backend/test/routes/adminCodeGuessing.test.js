// The emailed admin code must not be guessable, and is only for the admin
// whose password was just entered.
import { vi, describe, it, expect } from 'vitest';
vi.hoisted(() => { process.env.ADMIN_OTP_PROVIDER = 'dev'; }); // no real email

import request from 'supertest';
import app from '../helpers/app.js';

const email = process.env.ADMIN_EMAIL;

async function pastPassword() {
  const visitor = request.agent(app);
  const res = await visitor.post('/api/admin/login-start').send({ email, password: process.env.ADMIN_PASSWORD });
  expect(res.body.ok).toBe(true);
  return visitor;
}
const guess = (visitor, n, who = email) => visitor.post('/api/admin/verify-otp').send({ email: who, code: String(n).padStart(6, '0') });

describe('admin login code', () => {
  it('stops guessing after 10 tries, also from a fresh visit, without strangers locking the admin out', async () => {
    for (let n = 0; n < 15; n++) expect((await guess(request(app), n)).body.error).toBe('no-preauth');

    const visitor = await pastPassword();
    for (let n = 0; n < 10; n++) expect((await guess(visitor, n)).status).toBe(401);
    const blocked = await guess(visitor, 10);
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toMatch(/15 minutes/);
    expect((await guess(await pastPassword(), 11)).status).toBe(429);
  });

  it('refuses codes and resends for another admin account', async () => {
    const visitor = await pastPassword();
    const resend = await visitor.post('/api/admin/resend-otp').send({ email: 'other@test.local' });
    expect(resend.status).toBe(401);
    expect(resend.body.error).toBe('no-preauth');
    expect((await visitor.post('/api/admin/resend-otp').send({ email })).body.ok).toBe(true);
  });
});
