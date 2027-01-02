// Browser version, used only to test the screens on a computer.
import { api } from './api';
import { fileType } from './admin/format';

export function deleteDealerDocuments() {}
export async function fetchDealerDocument(dealerId, docId) {
  const data = await api.get(`/admin/dealers/${dealerId}/documents/${docId}`, { binary: true });
  const [type] = fileType(data);
  return async () => { window.open(URL.createObjectURL(new Blob([data], { type }))); };
}
