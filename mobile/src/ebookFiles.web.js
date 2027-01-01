// Browser version, used only to test the screens on a computer.
import { api } from './api';

const saved = new Map();
export const isSaved = (orderId, lang) => saved.has(`${orderId}-${lang}`);
export async function saveEbook(orderId, lang, onProgress) {
  await api.post(`/ebooks/orders/${orderId}/prepare?lang=${lang}`, {}, { timeout: 180000 });
  saved.set(`${orderId}-${lang}`, await api.get(`/ebooks/orders/${orderId}/download?lang=${lang}`, { binary: true, timeout: 600000, onProgress }));
}
export async function openEbook(orderId, lang) {
  window.open(URL.createObjectURL(new Blob([saved.get(`${orderId}-${lang}`)], { type: 'application/pdf' })));
}
export function deleteAllEbooks() { saved.clear(); }
