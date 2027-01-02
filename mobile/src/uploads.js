// Files chosen on the phone, and how they are put into a form.
import { Directory, File, Paths } from 'expo-file-system';

const folder = () => new Directory(Paths.cache, 'to-send');

export function deletePickedFiles() {
  if (folder().exists) folder().delete();
}

/** Opens the phone's file list. Returns { uri, name, type, size }, or null when nothing was chosen. */
export async function pickFile(types) {
  const { result, canceled } = await File.pickFileAsync({ mimeTypes: types });
  if (canceled) return null;
  // A file in Google Drive may not be on the phone yet, so make a full copy before sending it.
  // The chosen file is only known by a number; its copy in a folder gets the real name.
  const place = new Directory(folder(), String(Date.now()));
  place.create({ intermediates: true });
  await result.copy(place);
  const [copy] = place.list();
  return { uri: copy.uri, name: copy.name, type: result.type, size: copy.size };
}

export function deleteFile(uri) {
  try { new File(uri).delete(); } catch { /* already gone */ }
}

/** What FormData needs to upload a file: { uri, name, type }. */
export const filePart = async ({ uri, name, type }) => [{ uri, name, type }];
