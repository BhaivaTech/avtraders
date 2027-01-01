// Ebooks saved inside the app, so they open without internet.
import { Directory, File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { api } from './api';

const folder = () => new Directory(Paths.document, 'ebooks');
const fileFor = (orderId, lang) => new File(folder(), `${orderId}-${lang}.pdf`);
const READ_PERMISSION = 1; // Intent.FLAG_GRANT_READ_URI_PERMISSION

export const isSaved = (orderId, lang) => fileFor(orderId, lang).exists;

export async function saveEbook(orderId, lang, onProgress) {
  await api.post(`/ebooks/orders/${orderId}/prepare?lang=${lang}`, {}, { timeout: 180000 });
  const bytes = new Uint8Array(await api.get(`/ebooks/orders/${orderId}/download?lang=${lang}`, { binary: true, timeout: 600000, onProgress }));
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new Error('The download did not finish. Please try again.');
  if (!folder().exists) folder().create({ intermediates: true });
  // Written under another name first: a half-written book is never shown as saved.
  const part = new File(folder(), `${orderId}-${lang}.part`);
  if (part.exists) part.delete();
  part.create();
  await part.write(bytes);
  const target = fileFor(orderId, lang);
  if (target.exists) target.delete();
  await part.move(target);
}

export async function openEbook(orderId, lang) {
  await startActivityAsync('android.intent.action.VIEW', {
    data: fileFor(orderId, lang).contentUri, type: 'application/pdf', flags: READ_PERMISSION,
  });
}

export function deleteAllEbooks() {
  if (folder().exists) folder().delete();
}
