import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paymentResultUrl, paymentReturnUrl } from '../../src/utils/siteAddress.js';

const site = 'https://example.test';
const back = (origin) => new URL(paymentReturnUrl({ headers: { origin } }, 9, 'AV1_9')).origin;

describe('address used after paying', () => {
  beforeEach(() => { vi.stubEnv('BACKEND_BASE_URL', site); vi.stubEnv('PUBLIC_BASE_URL', `${site}/`); });
  afterEach(() => vi.unstubAllEnvs());

  it('returns buyers to the address they started from, with or without www', () => {
    expect(back('https://www.example.test')).toBe('https://www.example.test');
    expect(back(site)).toBe(site);
    vi.stubEnv('BACKEND_BASE_URL', 'https://www.example.test');
    expect(back(site)).toBe(site);
  });
  it.each([undefined, 'null', 'https://evil.test', 'https://www.example.test.evil.test', 'http://www.example.test', 'https://shop.example.test'])(
    'never returns buyers to another site: %s', (origin) => expect(back(origin)).toBe(site));
  it('stays on the current address for the result page', () => {
    expect(paymentResultUrl(9, 'success')).toBe('/payment-result?pid=9&status=success');
  });
  it('uses the full address when the website runs elsewhere', () => {
    vi.stubEnv('PUBLIC_BASE_URL', 'http://localhost:5173');
    expect(paymentResultUrl(9, 'success')).toBe('http://localhost:5173/payment-result?pid=9&status=success');
  });
});
