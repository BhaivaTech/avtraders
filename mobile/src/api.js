// All requests to the AV Traders backend.
// Uses XMLHttpRequest because it shares the phone's cookie store with the login
// session and reports upload progress. Files are downloaded with expo/fetch, which
// shares the same cookies and hands over large PDFs much faster.
import { Platform } from 'react-native';
import { fetch as fetchFile } from 'expo/fetch';
import { apiUrl, siteUrl } from '../app-settings';
import { uploadedPart } from './progress';

const VARIANT = process.env.EXPO_PUBLIC_APP_VARIANT === 'admin' ? 'admin' : 'farmer';

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status; // 0 = no connection
    this.data = data;
  }
}

let onExpired = () => {};
/** Called when the server says the login is no longer valid. */
export function setSessionExpiredHandler(fn) { onExpired = fn; }

export const fileUrl = (path) => {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${apiUrl}${path.startsWith('/') ? '' : '/'}${path}`;
};

/** Ebook covers that came with the website live there; uploaded ones live with the backend. */
export const coverUrl = (path) => (path?.startsWith('/images/')
  ? siteUrl + path.replace(/\.png$/, '.webp')
  : fileUrl(path));

const OFFLINE = 'No internet connection. Please check your network and try again.';
const SLOW = 'The internet is too slow right now. Please try again.';
const FAILED = 'Something went wrong. Please try again.';

/** Downloads a file. Returns its bytes as a Uint8Array. */
async function download(path, { headers, timeout = 180000, onProgress }) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);
  try {
    const res = await fetchFile(`${apiUrl}/api${path}`, { headers, credentials: 'include', signal: stop.signal });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new ApiError(data?.message || FAILED, res.status, data);
    }
    const total = Number(res.headers.get('content-length')) || 0;
    const parts = [];
    let size = 0;
    let percent = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      size += value.length;
      const now = total ? Math.min(100, Math.floor((size / total) * 100)) : 0;
      if (now > percent) { percent = now; onProgress?.(percent / 100); }
    }
    // A connection that drops halfway can look like a finished download.
    if (size < total) throw new ApiError(OFFLINE, 0);
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const part of parts) { bytes.set(part, at); at += part.length; }
    return bytes;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(stop.signal.aborted ? SLOW : OFFLINE, 0);
  } finally {
    clearTimeout(timer);
  }
}

function send(method, path, { body, headers, timeout = 30000, onProgress, signal }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${apiUrl}/api${path}`);
    xhr.withCredentials = true;
    xhr.timeout = timeout;
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    if (onProgress) {
      xhr.upload.onprogress = (e) => e.lengthComputable && e.total > 0 && onProgress(uploadedPart(e, Platform.OS !== 'web'));
    }
    xhr.onerror = () => reject(new ApiError(OFFLINE, 0));
    xhr.ontimeout = () => reject(new ApiError(SLOW, 0));
    xhr.onabort = () => reject(new ApiError('Stopped. Nothing was sent.', 0));
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.onload = () => {
      const ok = xhr.status >= 200 && xhr.status < 300;
      let data = null;
      try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (ok) return resolve(data);
      return reject(new ApiError(data?.message || FAILED, xhr.status, data));
    };
    xhr.send(body ?? null);
  });
}

let csrf = null;
let csrfRequest = null;
function csrfToken() {
  if (csrf) return Promise.resolve(csrf);
  csrfRequest ??= send('GET', '/csrf-token', { headers: { 'Cache-Control': 'no-cache' } })
    .then((d) => { csrf = d.csrf_token; return csrf; })
    .finally(() => { csrfRequest = null; });
  return csrfRequest;
}

async function request(method, path, options = {}, retried = false) {
  const headers = { Accept: 'application/json', 'X-AV-App': VARIANT };
  let { body } = options;
  if (method !== 'GET') {
    headers['X-CSRF-Token'] = await csrfToken();
    if (!(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body || {});
    }
  }
  try {
    if (options.binary) return await download(path, { ...options, headers });
    return await send(method, path, { ...options, body, headers });
  } catch (err) {
    if (err.status === 403 && String(err.data?.error).startsWith('csrf_token') && !retried) {
      csrf = null;
      return request(method, path, options, true);
    }
    if (err.status === 401 && !options.loginStep) onExpired();
    throw err;
  }
}

export const api = {
  get: (path, options) => request('GET', path, options),
  post: (path, body, options) => request('POST', path, { ...options, body }),
  patch: (path, body, options) => request('PATCH', path, { ...options, body }),
  put: (path, body, options) => request('PUT', path, { ...options, body }),
};
