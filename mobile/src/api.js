// All requests to the AV Traders backend.
// Uses XMLHttpRequest because it shares the phone's cookie store with the login
// session and reports upload and download progress.
import { apiUrl } from '../app-settings';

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

function send(method, path, { body, headers, timeout = 30000, onProgress, binary }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${apiUrl}/api${path}`);
    xhr.withCredentials = true;
    xhr.timeout = timeout;
    if (binary) xhr.responseType = 'arraybuffer';
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    if (onProgress) {
      const report = (e) => e.lengthComputable && e.total > 0 && onProgress(Math.min(1, e.loaded / e.total));
      if (binary) xhr.onprogress = report;
      else xhr.upload.onprogress = report;
    }
    xhr.onerror = () => reject(new ApiError('No internet connection. Please check your network and try again.', 0));
    xhr.ontimeout = () => reject(new ApiError('The internet is too slow right now. Please try again.', 0));
    xhr.onload = () => {
      const ok = xhr.status >= 200 && xhr.status < 300;
      if (binary && ok) return resolve(xhr.response);
      let data = null;
      if (!binary) { try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ } }
      if (ok) return resolve(data);
      return reject(new ApiError(data?.message || 'Something went wrong. Please try again.', xhr.status, data));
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
};
