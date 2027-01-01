// src/services/ebookPdf.js
// Private ebook storage and per-buyer locked copies.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Worker } from 'worker_threads';
import { EBOOK_DIR } from '../middlewares/upload.js';

const COPIES_DIR = path.join(EBOOK_DIR, 'copies');
fs.mkdirSync(COPIES_DIR, { recursive: true });

const WORKER_URL = new URL('../workers/personaliseEbook.js', import.meta.url);

function runWorker(workerData) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_URL, { workerData });
    worker.once('error', reject);
    worker.once('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ebook worker exited with code ${code}`))));
  });
}

// One book at a time, so several buyers at once cannot exhaust the server's memory.
let queue = Promise.resolve();
function personalise(data) {
  const job = queue.then(() => runWorker(data));
  queue = job.catch(() => {});
  return job;
}

const inFlight = new Map();

/** Returns the path of this order's locked copy, creating it on first use. */
export async function getLockedCopy(order) {
  const version = path.parse(order.file_name).name;
  const target = path.join(COPIES_DIR, `${order.id}-${version}.pdf`);
  if (fs.existsSync(target)) return target;
  if (!inFlight.has(target)) {
    inFlight.set(target, personalise({
      source: path.join(EBOOK_DIR, order.file_name),
      target,
      mobile: order.mobile,
      ownerPassword: order.owner_password,
    }).finally(() => inFlight.delete(target)));
  }
  await inFlight.get(target);
  return target;
}

/** Checks an uploaded PDF by really locking a test copy of it. */
export async function assertPdfCanBeLocked(fileName, label = '') {
  const target = path.join(COPIES_DIR, `check-${crypto.randomUUID()}.pdf`);
  try {
    await personalise({ source: path.join(EBOOK_DIR, fileName), target, mobile: '0000000000', ownerPassword: crypto.randomUUID() });
  } catch {
    throw Object.assign(new Error(`The ${label ? `${label} ` : ''}PDF could not be read. Upload a normal PDF without a password.`), { status: 400 });
  } finally {
    await fs.promises.rm(target, { force: true });
  }
}
