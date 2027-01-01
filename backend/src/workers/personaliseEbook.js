// src/workers/personaliseEbook.js
// Watermarks every page with the buyer's number and password-protects the PDF.
// Runs in a worker thread: large books take seconds of CPU time and would
// otherwise freeze chat and every other request.

import fs from 'fs/promises';
import { workerData } from 'worker_threads';
import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';

const { source, target, mobile, ownerPassword } = workerData;

const pdf = await PDFDocument.load(await fs.readFile(source));
const font = await pdf.embedFont(StandardFonts.HelveticaBold);
const text = `Licensed to ${mobile}`;
const SLANT = 35;
const cos = Math.cos(SLANT * Math.PI / 180);
const sin = Math.sin(SLANT * Math.PI / 180);

for (const page of pdf.getPages()) {
  const { x, y, width: w, height: h } = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  // Works in the page as the reader sees it, then converts to the stored page.
  const sideways = angle === 90 || angle === 270;
  const [viewWidth, viewHeight] = sideways ? [h, w] : [w, h];
  const toPage = {
    90: (u, v) => [x + w - v, y + u],
    180: (u, v) => [x + w - u, y + h - v],
    270: (u, v) => [x + v, y + h - u],
  }[angle] || ((u, v) => [x + u, y + v]);

  const size = Math.min(viewWidth, viewHeight) * 0.07;
  const length = font.widthOfTextAtSize(text, size);
  const centres = viewWidth > viewHeight ? [[0.26, 0.5], [0.74, 0.5]] : [[0.5, 0.82], [0.5, 0.5], [0.5, 0.18]];
  for (const [centreX, centreY] of centres) {
    const [px, py] = toPage(viewWidth * centreX - length / 2 * cos, viewHeight * centreY - length / 2 * sin);
    // Mid grey shows faintly on both pale pages and dark covers.
    page.drawText(text, { x: px, y: py, size, font, color: rgb(0.5, 0.5, 0.5), opacity: 0.16, rotate: degrees(angle + SLANT) });
  }
}

pdf.encrypt({
  // Opens in far more readers than the AES-256 default, including Windows' own.
  algorithm: 'AES-128',
  userPassword: mobile,
  ownerPassword,
  permissions: { printing: false, copying: false, modifying: false, annotating: false, documentAssembly: false, contentAccessibility: true },
});

// Write then rename, so a crash never leaves a half-written book behind.
await fs.writeFile(`${target}.tmp`, await pdf.save());
await fs.rename(`${target}.tmp`, target);
