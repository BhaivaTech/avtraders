import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanAmount, ebookProblem, fileSize, plainName, quotationProblem, trackingProblem } from '../src/admin/checks.js';

const MB = 1024 * 1024;
const pdf = (size = MB) => ({ type: 'application/pdf', size });

test('reads amounts the way people type them', () => {
  assert.equal(cleanAmount('₹1,250.50'), '1250.50');
  for (const amount of ['', '0', '0.00', '.', '1.2.3', '12.345']) assert.match(quotationProblem({ amount, file: pdf() }), /amount/, amount);
  assert.match(quotationProblem({ amount: '1000001', file: pdf() }), /at most/);
  assert.equal(quotationProblem({ amount: '1000000', file: pdf(15 * MB) }), '');
  assert.equal(quotationProblem({ amount: '0.50', file: { type: 'image/webp', size: 10 } }), '');
});

test('accepts only files the website can take for a quotation', () => {
  assert.match(quotationProblem({ amount: '10', file: null }), /Choose/);
  assert.match(quotationProblem({ amount: '10', file: { type: 'application/msword', size: 10 } }), /type of file/);
  assert.match(quotationProblem({ amount: '10', file: pdf(15 * MB + 1) }), /15 MB at most/);
});

test('needs a tracking number and a full link', () => {
  const link = 'https://www.vrlgroup.in/Tracking/TrackShipment';
  assert.equal(trackingProblem({ number: ' VRL1 ', link }), '');
  assert.match(trackingProblem({ number: '  ', link }), /number/);
  for (const bad of ['', 'vrlgroup.in', 'https://', 'javascript:alert(1)', 'https://a b.in']) assert.match(trackingProblem({ number: '1', link: bad }), /link/, bad);
});

test('checks an ebook before a long upload', () => {
  const form = { crop: 'Ginger', title: 'Book', subtitle: '', price: '', status: 'coming_soon' };
  const cover = { type: 'image/jpeg', size: MB };
  assert.equal(ebookProblem(form, { cover }, {}), '');
  assert.equal(ebookProblem(form, {}, { cover: '/a.jpg' }), '');
  assert.match(ebookProblem(form, {}, {}), /cover/);
  assert.match(ebookProblem({ ...form, title: ' ' }, { cover }, {}), /title/);
  assert.match(ebookProblem({ ...form, price: '1.999' }, { cover }, {}), /price/);
  const sale = { ...form, status: 'published', price: '199' };
  assert.match(ebookProblem(sale, { cover }, {}), /PDF/);
  assert.equal(ebookProblem(sale, { cover, pdf_kn: pdf() }, {}), '');
  assert.equal(ebookProblem(sale, {}, { cover: '/a.jpg', pdf_name: 'a.pdf' }), '');
  assert.match(ebookProblem({ ...sale, price: '0' }, { cover, pdf: pdf() }, {}), /at least/);
  assert.match(ebookProblem(sale, { cover, pdf: { type: 'image/png', size: 1 } }, {}), /not a PDF/);
  assert.match(ebookProblem(sale, { pdf: pdf(30 * MB), pdf_kn: pdf(16 * MB) }, { cover: '/a.jpg' }), /46\.0 MB together/);
});

test('names files so they look right on the website', () => {
  assert.equal(plainName('My Ginger book (final).PDF', 'ginger'), 'My-Ginger-book-final.pdf');
  assert.equal(plainName('ಶುಂಠಿ.pdf', 'ebook-kannada'), 'ebook-kannada.pdf');
  assert.equal(plainName(null, 'ebook-english'), 'ebook-english.pdf');
  assert.deepEqual([500, 84000, 4.25 * MB].map(fileSize), ['1 KB', '82 KB', '4.3 MB']);
});
