import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { api } from '../lib/api.js';
import { coverSrc, LANGUAGES, rupees, useEbooks } from '../lib/ebooks.js';
import '../components/Ebooks.css';

export default function Ebooks() {
  const navigate = useNavigate();
  const { books, loggedIn, onSale, reload } = useEbooks();
  const [buying, setBuying] = useState(null);
  const [error, setError] = useState('');

  async function buy(book) {
    if (!loggedIn) return navigate('/farmers?next=/ebooks');
    setBuying(book.id);
    setError('');
    try {
      const { data } = await api.post(`/ebooks/${book.id}/buy`, {}, { timeout: 60000 });
      window.location.href = data.redirectUrl;
    } catch (err) {
      setBuying(null);
      if (err?.response?.status === 401) return navigate('/farmers?next=/ebooks');
      if (err?.response?.data?.error === 'already_owned') return navigate('/farmers/ebooks');
      setError(err?.response?.data?.message || 'Could not start the payment. Please try again.');
      reload();
    }
  }

  return (
    <div className="ebooks-page">
      <Seo title={onSale ? 'Crop Care Ebooks — AV Traders Agri Clinic' : 'Ebooks Coming Soon — AV Traders Agri Clinic'}
        description={onSale ? 'Buy and download the Your Crop’s Own Doctor ebook series by Dr A Venugopal: crop-specific guides from planting to harvest.' : 'Discover the upcoming Your Crop’s Own Doctor ebook series by Dr A Venugopal: Ginger, Tomato and Watermelon. Coming soon to AV Traders Agri Clinic.'}
        canonical="/ebooks" />
      <header className="ebooks-intro">
        <span className="ebook-status"><span aria-hidden="true" /> {onSale ? 'Now available' : 'Coming soon'}</span>
        <p className="ebook-eyebrow">THE FIELD LIBRARY · AV TRADERS</p>
        <h1>Your crop’s<br /><em>own doctor.</em></h1>
        <p className="ebooks-intro-text">{onSale ? 'Crop-specific guides that bring scientific farming knowledge closer to you. Buy once and download any time.' : 'A new chapter in crop care is on its way. Explore our upcoming crop-specific ebook collection, created to bring scientific farming knowledge closer to you.'}</p>
        <div className="ebooks-author"><span className="ebooks-author-mark" aria-hidden="true">AV</span><div><strong>Dr A Venugopal</strong><span>M.Sc. (Agriculture)</span></div></div>
      </header>
      <section className="ebooks-collection" aria-labelledby="ebooks-collection-title">
        <div className="ebooks-collection-heading"><h2 id="ebooks-collection-title">Meet the collection</h2>{onSale ? <Link to="/farmers/ebooks">My ebooks</Link> : <span>Crop-specific series. Coming soon.</span>}</div>
        {error && <p className="ebook-error" role="alert">{error}</p>}
        <div className="ebooks-grid">
          {books.map((book, index) => (
            <article className="ebook-card" key={book.slug}>
              <div className={`ebook-cover-stage ebook-cover-${book.slug}`}>
                <span className="ebook-cover-number" aria-hidden="true">0{index + 1}</span>
                <img src={coverSrc(book.cover)} alt={`${book.title}, ${book.crop} series, by Dr A Venugopal`}
                  width="1113" height="1413" loading="lazy" decoding="async" />
              </div>
              <div className="ebook-card-copy">
                <div className="ebook-card-topline"><span className="ebook-crop-label">{book.crop} series</span>{!book.available && !book.owned && <span className="ebook-card-status">Coming soon</span>}</div>
                <h3>{book.title}</h3>
                <p>{book.subtitle}</p>
                <span className="ebook-card-author">By Dr A Venugopal</span>
                {book.languages?.length > 0 && (
                  <ul className="ebook-languages" aria-label="Languages">
                    {LANGUAGES.map(([lang, name]) => (book.languages.includes(lang)
                      ? <li key={lang}>✓ {name} PDF</li>
                      : <li key={lang} className="is-missing">Not available in {name}</li>))}
                  </ul>
                )}
                {book.owned ? (
                  <div className="ebook-buy-row"><span>You own this ebook</span><Link className="ebook-buy" to="/farmers/ebooks">Download</Link></div>
                ) : book.available && (
                  <div className="ebook-buy-row">
                    <span className="ebook-price">{rupees(book.price)}</span>
                    <button type="button" className="ebook-buy" aria-label={`Buy the ${book.crop} ebook`} disabled={buying !== null} onClick={() => buy(book)}>
                      {buying === book.id ? 'Opening payment…' : loggedIn ? 'Buy now' : 'Log in to buy'}
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      <aside className="ebooks-launch-note" aria-labelledby="ebooks-launch-title">
        <svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M16 8C11 4 6 5 3 6v21c5-2 9-1 13 2 4-3 8-4 13-2V6c-3-1-8-2-13 2Zm0 0v21" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M7 11c2-.3 4 .1 5 1m-5 4c2-.3 4 .1 5 1m8-5c1-1 3-1.3 5-1m-5 6c1-1 3-1.3 5-1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <div><h2 id="ebooks-launch-title">{onSale ? 'How it works' : 'Good things take a little growing.'}</h2><p>{onSale ? 'Log in with your mobile number, pay through PhonePe and download your PDFs from My ebooks. When a book comes in Kannada and English, one payment gives you both. Your 10-digit mobile number is the password that opens them.' : 'These ebooks are coming soon. Purchase and download details will be available when the collection launches.'}</p></div>
        <Link to="/">Back to homepage <span aria-hidden="true">↗</span></Link>
      </aside>
    </div>
  );
}
