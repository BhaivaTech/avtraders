// src/pages/MyEbooks.jsx
// Ebooks bought by the logged-in farmer.
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { api } from '../lib/api.js';
import { coverSrc, downloadUrl, LANGUAGES, rupees } from '../lib/ebooks.js';
import '../components/Ebooks.css';

export default function MyEbooks() {
  const [books, setBooks] = useState(null);
  const [error, setError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [preparing, setPreparing] = useState(null);

  const onError = useCallback((err, fallback) => {
    if (err?.response?.status === 401) setNeedsLogin(true);
    else setError(err?.response?.data?.message || fallback);
  }, []);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/ebooks/mine', { timeout: 60000 });
      setBooks(data.ebooks);
    } catch (err) {
      onError(err, 'Could not load your ebooks. Please try again.');
    }
  }, [onError]);
  useEffect(() => { load(); }, [load]);

  async function download(orderId, lang) {
    setPreparing(`${orderId}-${lang}`);
    setError('');
    try {
      await api.post(`/ebooks/orders/${orderId}/prepare`, {}, { params: { lang }, timeout: 180000 });
      window.location.href = downloadUrl(orderId, lang);
    } catch (err) {
      onError(err, 'Could not prepare the download. Please try again.');
    } finally {
      setPreparing(null);
    }
  }

  return (
    <div className="ebooks-page my-ebooks">
      <Seo title="My ebooks — AV Traders Agri Clinic" canonical="/farmers/ebooks" noindex />
      <div className="ebooks-collection-heading">
        <h1>My ebooks</h1>
        <Link to="/farmers">Back to farmer support</Link>
      </div>

      {needsLogin ? (
        <div className="my-ebooks-empty">
          <p>Your login has expired. Please log in again to see your ebooks.</p>
          <Link className="ebook-buy" to="/farmers?next=/farmers/ebooks">Log in</Link>
        </div>
      ) : (
        <>
          {error && <p className="ebook-error" role="alert">{error} {!books && <button type="button" onClick={load}>Try again</button>}</p>}
          {!books && !error && <p role="status">Loading your ebooks…</p>}
          {books?.length === 0 && (
            <div className="my-ebooks-empty">
              <p>You have not bought any ebooks yet.</p>
              <Link className="ebook-buy" to="/ebooks">See the ebooks</Link>
            </div>
          )}
          {books?.length > 0 && (
            <ul className="my-ebooks-list">
              {books.map((b) => (
                <li key={b.order_id}>
                  <img src={coverSrc(b.cover)} alt="" width="96" height="122" loading="lazy" />
                  <div>
                    <span className="ebook-crop-label">{b.crop}</span>
                    <h2>{b.title}</h2>
                    <p>{b.status === 'paid' ? 'Bought' : 'Started'} on {new Date(b.purchased_at).toLocaleDateString('en-IN')} · {rupees(b.amount)}</p>
                    {b.status === 'paid' ? (
                      <>
                        <p className="my-ebooks-password">To open {b.languages.length > 1 ? 'either PDF' : 'the PDF'}, enter your mobile number <strong>{b.mobile}</strong> as the password, without +91 or spaces.</p>
                        <div className="my-ebooks-downloads">
                          {LANGUAGES.map(([lang, name]) => (b.languages.includes(lang) ? (
                            <button type="button" key={lang} className="ebook-buy" disabled={preparing !== null} onClick={() => download(b.order_id, lang)}>
                              {preparing === `${b.order_id}-${lang}` ? 'Preparing your PDF…' : `Download ${name} PDF`}
                            </button>
                          ) : <span key={lang} className="ebook-unavailable">Not available in {name}</span>))}
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="my-ebooks-password">Payment not confirmed yet. If you have paid, your ebook will appear here once PhonePe confirms it.</p>
                        <button type="button" className="ebook-buy ebook-buy-plain" onClick={load}>Check payment again</button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
