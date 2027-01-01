// src/lib/ebooks.js
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { buildMediaUrl, resolveApiOrigin } from './endpoint.js';
import { upcomingEbooks } from '../data/ebooks.js';

// The built-in covers also exist as much smaller .webp files.
export const coverSrc = (cover) => (cover?.startsWith('/uploads/')
  ? buildMediaUrl(cover)
  : cover?.replace(/^(\/images\/ebooks\/.+)\.png$/, '$1.webp'));
export const rupees = (amount) => {
  const n = Number(amount || 0);
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`;
};
export const downloadUrl = (orderId, lang) => `${resolveApiOrigin()}/api/ebooks/orders/${orderId}/download?lang=${lang}`;
export const LANGUAGES = [['kn', 'Kannada'], ['en', 'English']];

const NEXT_PAGES = ['/ebooks', '/farmers/ebooks'];
/** The page to open after farmer login, limited to pages we know. */
export function nextAfterLogin(search) {
  const next = new URLSearchParams(search).get('next');
  return NEXT_PAGES.includes(next) ? next : null;
}

/** Shop list. Shows the built-in "coming soon" books until the server answers. */
export function useEbooks() {
  const [state, setState] = useState({ books: upcomingEbooks, loggedIn: false, copiesSold: 0 });
  const reload = useCallback(async () => {
    try {
      const { data } = await api.get('/ebooks');
      if (data?.ok) setState({ books: data.ebooks, loggedIn: data.logged_in, copiesSold: data.copies_sold || 0 });
    } catch { /* keep what is on screen */ }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, onSale: state.books.some((b) => b.available), reload };
}
