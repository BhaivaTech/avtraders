// A dealer's certificate, opened in the phone's own PDF or photo app.
import { Directory, File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { api } from './api';
import { fileType } from './admin/format';

const folder = () => new Directory(Paths.cache, 'dealer-docs');
const READ_PERMISSION = 1; // Intent.FLAG_GRANT_READ_URI_PERMISSION

export function deleteDealerDocuments() {
  if (folder().exists) folder().delete();
}

/** Downloads the file and returns a function that opens it. Only the newest one stays on the phone. */
export async function fetchDealerDocument(dealerId, docId) {
  const bytes = await api.get(`/admin/dealers/${dealerId}/documents/${docId}`, { binary: true });
  const kind = fileType(bytes);
  if (!kind) throw new Error('This file cannot be opened on the phone. Please open it on the website.');
  deleteDealerDocuments();
  folder().create({ intermediates: true });
  const file = new File(folder(), `dealer-${dealerId}-${docId}.${kind[1]}`);
  file.create();
  await file.write(bytes);
  return () => startActivityAsync('android.intent.action.VIEW', { data: file.contentUri, type: kind[0], flags: READ_PERMISSION });
}
