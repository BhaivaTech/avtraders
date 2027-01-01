import React from 'react';
import { Link } from 'react-router-dom';
import { coverSrc, useEbooks } from '../lib/ebooks.js';
import './Ebooks.css';

export default function EbookBanner() {
  const { books, onSale, copiesSold } = useEbooks();
  const soldTens = Math.floor(copiesSold / 10) * 10; // 57 copies reads "50+"
  return (
    <section className="ebook-banner" aria-labelledby="ebook-banner-title">
      <div className="ebook-banner-copy">
        <span className="ebook-status ebook-status-light"><span aria-hidden="true" /> {onSale ? 'Now available' : 'Coming soon'}</span>
        <p className="ebook-eyebrow">THE AV TRADERS EBOOK COLLECTION</p>
        <h2 id="ebook-banner-title">Your crop’s own doctor.<br /><em>{onSale ? 'Now a page away.' : 'Soon, a page away.'}</em></h2>
        <p className="ebook-banner-description">Introducing crop-specific guides by Dr A Venugopal. A new way to explore crop health and farming, from the first planting to the harvest.</p>
        <p className="ebook-banner-series">Ginger <span aria-hidden="true">·</span> Tomato <span aria-hidden="true">·</span> Watermelon</p>
        {onSale && soldTens > 0 && <p className="ebook-banner-sold"><strong>{soldTens.toLocaleString('en-IN')}+</strong> <span>copies already sold</span></p>}
        <Link className="ebook-banner-link" to="/ebooks">{onSale ? 'Buy the ebooks' : 'Explore the upcoming ebooks'}
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </Link>
      </div>
      <div className="ebook-banner-covers">
        {books.slice(0, 3).map(book => (
          <img key={book.slug} src={coverSrc(book.cover)}
            alt={`${book.title} — ${book.crop} series book cover`}
            width="1113" height="1413" loading="lazy" decoding="async" />
        ))}
        <span className="ebook-banner-shelf" aria-hidden="true" />
      </div>
    </section>
  );
}
