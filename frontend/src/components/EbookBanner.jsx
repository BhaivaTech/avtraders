import React from 'react';
import { Link } from 'react-router-dom';
import { upcomingEbooks } from '../data/ebooks.js';
import './Ebooks.css';

export default function EbookBanner() {
  return (
    <section className="ebook-banner" aria-labelledby="ebook-banner-title">
      <div className="ebook-banner-copy">
        <span className="ebook-status ebook-status-light"><span aria-hidden="true" /> Coming soon</span>
        <p className="ebook-eyebrow">THE AV TRADERS EBOOK COLLECTION</p>
        <h2 id="ebook-banner-title">Your crop’s own doctor.<br /><em>Soon, a page away.</em></h2>
        <p className="ebook-banner-description">Introducing crop-specific guides by Dr A Venugopal. A new way to explore crop health and farming, from the first planting to the harvest.</p>
        <p className="ebook-banner-series">Ginger <span aria-hidden="true">·</span> Tomato <span aria-hidden="true">·</span> Watermelon</p>
        <Link className="ebook-banner-link" to="/ebooks">Explore the upcoming ebooks <span aria-hidden="true">↗</span></Link>
      </div>
      <div className="ebook-banner-covers">
        {upcomingEbooks.map(book => (
          <img key={book.slug} src={book.cover}
            alt={`${book.title} — ${book.crop} series book cover`}
            width="1113" height="1413" loading="lazy" decoding="async" />
        ))}
        <span className="ebook-banner-shelf" aria-hidden="true" />
      </div>
    </section>
  );
}
