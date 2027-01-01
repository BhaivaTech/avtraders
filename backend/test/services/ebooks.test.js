import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import request from 'supertest';
import { PDFDocument } from '@cantoo/pdf-lib';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { csrfCookieSetter, csrfProtect } from '../../src/middlewares/csrf.js';
import cookieParser from 'cookie-parser';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'av-ebooks-'));
vi.stubEnv('PRIVATE_UPLOAD_ROOT', dir);
const { getLockedCopy, assertPdfCanBeLocked } = await import('../../src/services/ebookPdf.js');
const { EBOOK_DIR } = await import('../../src/middlewares/upload.js');
afterAll(() => { vi.unstubAllEnvs(); fs.rmSync(dir, { recursive: true, force: true }); });

describe('buyer copies of an ebook', () => {
  it('opens only with the buyer’s mobile number', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    fs.writeFileSync(path.join(EBOOK_DIR, 'book.pdf'), await pdf.save());
    const copy = await getLockedCopy({ id: 7, file_name: 'book.pdf', mobile: '9876543210', owner_password: 'owner' });
    const bytes = fs.readFileSync(copy);
    await expect(PDFDocument.load(bytes)).rejects.toThrow();
    await expect(PDFDocument.load(bytes, { password: '9123456780' })).rejects.toThrow();
    expect((await PDFDocument.load(bytes, { password: '9876543210' })).getPageCount()).toBe(1);
  });

  it('rejects a file that is not a readable PDF and leaves no test copy', async () => {
    fs.writeFileSync(path.join(EBOOK_DIR, 'bad.pdf'), 'nope');
    await expect(assertPdfCanBeLocked('bad.pdf')).rejects.toMatchObject({ status: 400 });
    expect(fs.readdirSync(path.join(EBOOK_DIR, 'copies')).some((f) => f.startsWith('check-'))).toBe(false);
  });
});

describe('PhonePe callbacks under the /api mount', () => {
  it('are not blocked by CSRF, while other writes still are', async () => {
    const app = express();
    app.use(cookieParser(), csrfCookieSetter);
    app.use('/api', csrfProtect);
    app.post('*', (_req, res) => res.json({ ok: true }));
    vi.stubEnv('CSRF_DISABLED', '');
    expect((await request(app).post('/api/payment/webhook')).status).toBe(200);
    expect((await request(app).post('/api/ebooks/1/buy')).status).toBe(403);
  });
});
