// Homepage content below the seed-to-harvest story.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CONTACT_EMAIL, CONTACT_PHONE, WHATSAPP_URL } from '../lib/config.js';
import './HomeSections.css';

const photo = (name) => `/images/home/${name}.webp`;
const VIDEO_ID = 'nn6O27lkbrQ';

const STATS = [
  [30, '+', 'Years of experience'],
  [6000, '+', 'Farmers helped'],
  [200, '+', 'Training sessions'],
  [90, '%', 'Success rate'],
];

const SERVICES = [
  {
    name: 'Diagnosis', title: 'Plant health management', photo: 'tomato-check', alt: 'Dr Venugopal checking tall tomato plants in a field',
    text: 'Advanced disease diagnosis, integrated pest management, and nutrient deficiency detection with customized treatment plans.',
    items: ['Photo-based disease identification', 'Integrated pest management strategies', 'Nutrient deficiency detection and correction'],
    note: 'Reduce unnecessary chemical usage while protecting crops.',
  },
  {
    name: 'Soil care', title: 'Soil and fertility solutions', photo: 'cabbage-field', alt: 'Three people standing among long rows of cabbage',
    text: 'Comprehensive soil testing, fertility enhancement, and sustainable soil and water management for long-term productivity.',
    items: ['Comprehensive soil testing and analysis', 'Fertility enhancement programs', 'Micronutrient optimization'],
    note: 'Improve soil health today for better harvests tomorrow.',
  },
  {
    name: 'Consultancy', title: 'Agricultural consultancy', photo: 'gourd-trellis', alt: 'Two men talking under a trellis of gourd vines',
    text: 'From crop planning and scientific rotation to market strategy and wholesale input supply: guidance you can trust.',
    items: ['Crop planning and scientific rotation', 'Smart technology integration', 'Market strategy and price guidance'],
    note: 'We stand with farmers at every step: production, protection, and profit.',
  },
];

const PROMISES = [
  ['Real-time expert chat', 'Share photos, get a diagnosis, and receive treatment plans in English or Kannada.', 'M4 5h16v11H9l-5 4z M8 9h8 M8 12h5'],
  ['Genuine products only', 'Every product we supply is verified for quality and authenticity.', 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z M9 12l2 2 4-4'],
  ['Science-backed advice', 'Spray schedules matched to crop stage, soil testing, and nutrient management.', 'M9 3h6 M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3 M7.5 15h9'],
  ['Pan-India delivery', 'LR tracking, secure payments, and a GST invoice for every order.', 'M2 6h12v10H2z M14 9h4l4 4v3h-8z M6 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M18 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z'],
];

// Name, caption, width, height
const GALLERY = [
  ['field-visit', 'Talking through the crop with farmers', 1400, 790],
  ['rose-field', 'Out in a rose field', 1400, 791],
  ['clinic-desk', 'Dr Venugopal at the clinic', 780, 520],
  ['tomato-check', 'A closer look at tomato plants', 1400, 797],
  ['crop-charts', 'Explaining crop problems with photo charts', 780, 520],
  ['gourd-trellis', 'Under the gourd vines', 1400, 791],
  ['clinic-shelves', 'Crop-care products at our shop', 780, 520],
  ['cabbage-field', 'Walking the cabbage rows', 1400, 793],
  ['clinic-poster', 'Our clinic in Doddaballapura', 780, 640],
];

const STORIES = [
  ['Mohan Kumar', 'Malavalli, Mandya', 'I have been following Dr. Venugopal Sir for the past 3 years. Since then, all my crops have been successful and profitable. I’m from Malavalli, Mandya, and though I’ve never visited their shop, I’ve been receiving genuine products regularly through VRL. The trust and results speak for themselves.'],
  ['Manjunath', 'Hoskote', 'Earlier I used to buy chemicals from local shops without knowing if they were genuine. The strong smell and harmful nature of those products even started affecting my health. After switching to genuine products from AV Traders under Dr. Venugopal’s guidance, my crops became healthier, yields improved, and even my own health recovered.'],
  ['Ramesh Gowda', 'Hassan', 'I was struggling with soil that had lost fertility due to excessive chemical use. After consulting Dr. Venugopal Sir and following eco-friendly practices suggested by AV Traders, I not only revived my soil but also saw a bumper yield in paddy and vegetables. Today, I save on costs, earn better profits, and farm with confidence again.'],
];

const LESSONS = [
  ['Crop management', 'Step-by-step videos in the local language'],
  ['Soil health', 'Balanced nutrition, testing and long-term fertility'],
  ['Water management', 'Irrigation planning that saves water and improves yield'],
  ['Crop rotation', 'Scientific rotations that protect soil life and reduce pests'],
  ['Market prices', 'Insights and strategies for better pricing and profit'],
  ['Farmer success stories', 'Higher yields with less cost and fewer chemicals'],
];

const Arrow = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;

/** Marks [data-reveal] elements as they scroll in. Everything is visible without it. */
function useReveal(root) {
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.dataset.reveal = 'in';
      observer.unobserve(entry.target);
    }), { rootMargin: '0px 0px -10% 0px' });
    el.querySelectorAll('[data-reveal]').forEach((node) => observer.observe(node));
    el.dataset.motion = 'on';
    return () => observer.disconnect();
  }, [root]);
}

/** Counts up once when first seen; the real number is there from the start. */
function Stat({ value, suffix, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / 1300);
        el.textContent = `${Math.round(value * (1 - (1 - t) ** 3)).toLocaleString('en-IN')}${suffix}`;
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [value, suffix]);
  return <li><strong ref={ref} className="notranslate">{value.toLocaleString('en-IN')}{suffix}</strong><span>{label}</span></li>;
}

function Services() {
  const [active, setActive] = useState(0);
  const list = useRef(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    // The service crossing the middle of the screen decides the photo.
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) setActive(Number(entry.target.dataset.index));
    }), { rootMargin: '-50% 0px -50% 0px' });
    list.current.querySelectorAll('article').forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return (
    <section className="hs-services hs-wide" aria-labelledby="hs-services-title">
      <div className="hs-services-photos" aria-hidden="true">
        {SERVICES.map((s, i) => <img key={s.photo} src={photo(s.photo)} alt="" loading="lazy" decoding="async" className={i === active ? 'is-active' : ''} />)}
        <span>{SERVICES[active].name}</span>
      </div>
      <div className="hs-services-list" ref={list}>
        <header data-reveal=""><h2 id="hs-services-title">What we do for <em>your farm</em></h2>
          <p>From field diagnosis to doorstep delivery, our expert team covers every step of your crop’s health journey.</p></header>
        {SERVICES.map((s, i) => (
          <article key={s.title} data-index={i} className={i === active ? 'is-active' : ''}>
            <img className="hs-services-inline" src={photo(s.photo)} alt={s.alt} loading="lazy" decoding="async" width="1400" height="792" />
            <h3>{s.title}</h3>
            <p>{s.text}</p>
            <ul>{s.items.map((item) => <li key={item}>{item}</li>)}</ul>
            <p className="hs-services-note">{s.note}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function Gallery() {
  const strip = useRef(null);
  const move = (direction) => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.current.scrollBy({ left: direction * strip.current.clientWidth * 0.7, behavior: still ? 'auto' : 'smooth' });
  };
  return (
    <section className="hs-gallery" aria-labelledby="hs-gallery-title">
      <div className="hs-heading-row" data-reveal="">
        <h2 id="hs-gallery-title">In the field, <em>and at the clinic</em></h2>
        <div className="hs-gallery-buttons">
          <button type="button" aria-label="Previous photos" onClick={() => move(-1)}><Arrow /></button>
          <button type="button" aria-label="More photos" onClick={() => move(1)}><Arrow /></button>
        </div>
      </div>
      <ul className="hs-gallery-strip hs-bleed" ref={strip} tabIndex={0} aria-label="Photos, scroll sideways for more">
        {GALLERY.map(([name, caption, width, height]) => (
          <li key={name} className={name === 'clinic-poster' ? 'is-poster' : ''}>
            <figure><img src={photo(name)} alt="" width={width} height={height} loading="lazy" decoding="async" /><figcaption>{caption}</figcaption></figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Video() {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="hs-video" data-reveal="">
      {playing ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1`} title="Rose transformation in 6 months, by Dr A Venugopal"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      ) : (
        <button type="button" onClick={() => setPlaying(true)}>
          <img src={photo('rose-field')} alt="" loading="lazy" decoding="async" />
          <span className="hs-video-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
          <span className="hs-video-title"><small>Watch on YouTube</small>Rose transformation in 6 months</span>
        </button>
      )}
    </div>
  );
}

export default function HomeSections() {
  const root = useRef(null);
  useReveal(root);
  return (
    <div className="hs" id="home-content" ref={root}>
      <section className="hs-intro" aria-labelledby="hs-intro-title">
        <div className="hs-intro-copy" data-reveal="">
          <h1 id="hs-intro-title">Healthy plants, <em>prosperous farmers.</em></h1>
          <p>The fastest growing agro-input supply company, trusted by 6000+ farmers across Karnataka. Quality products, expert guidance, and eco-friendly farming practices.</p>
          <div className="hs-actions">
            <Link className="hs-button" to="/farmers">Farmer Support <Arrow /></Link>
            <Link className="hs-button is-plain" to="/dealers">Distributor Portal</Link>
          </div>
          <p className="hs-intro-links"><Link to="/contact">Contact our team</Link><a href={WHATSAPP_URL} target="_blank" rel="noreferrer">Message us on WhatsApp</a><span>English and Kannada support</span></p>
        </div>
        <div className="hs-intro-photos" data-reveal="">
          <img src={photo('field-visit')} alt="Dr Venugopal talking with farmers in a green field" width="1400" height="790" />
          <img src={photo('tomato-check')} alt="Dr Venugopal checking tall tomato plants" width="1400" height="797" />
        </div>
        <ul className="hs-stats">{STATS.map(([value, suffix, label]) => <Stat key={label} value={value} suffix={suffix} label={label} />)}</ul>
      </section>

      <Services />

      <section className="hs-promises" aria-labelledby="hs-promises-title">
        <h2 id="hs-promises-title" data-reveal="">Why farmers <em>trust us</em></h2>
        <ul>
          {PROMISES.map(([title, text, path]) => (
            <li key={title} data-reveal="">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
              <h3>{title}</h3><p>{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="hs-founder hs-bleed" aria-labelledby="hs-founder-title">
        <img src={photo('founder')} alt="Dr A Venugopal" loading="lazy" decoding="async" width="1100" height="1100" />
        <div data-reveal="">
          <blockquote>When plants grow healthy, <em>farmers grow wealthy.</em></blockquote>
          <h2 id="hs-founder-title">Dr. A. Venugopal</h2>
          <p className="hs-founder-role">Founder and Chief Plant Doctor</p>
          <p>With over 30 years of experience in agricultural sciences, Dr. Venugopal has transformed the lives of thousands of farmers through innovative training programs, diagnostic techniques, and sustainable consultations, bridging traditional wisdom and modern agri-tech.</p>
          <Link className="hs-button is-light" to="/about">More about us <Arrow /></Link>
        </div>
      </section>

      <Gallery />

      <section className="hs-stories" aria-labelledby="hs-stories-title">
        <h2 id="hs-stories-title" data-reveal="">Real farmers, <em>real results</em></h2>
        <div>
          {STORIES.map(([name, place, quote]) => (
            <figure key={name} data-reveal="">
              <blockquote>{quote}</blockquote>
              <figcaption><span aria-hidden="true">{name[0]}</span><div><strong>{name}</strong>{place}</div></figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="hs-learn" aria-labelledby="hs-learn-title">
        <Video />
        <div data-reveal="">
          <h2 id="hs-learn-title">Learn from <em>expert-led training</em></h2>
          <p>Knowledge is the most powerful tool for farmers. Our videos and demos share practical guidance you can use in your own fields.</p>
          <dl>{LESSONS.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
          <a className="hs-button" href="https://youtube.com/@dravenugopal" target="_blank" rel="noreferrer">Subscribe on YouTube <Arrow /></a>
        </div>
      </section>

      <section className="hs-end hs-bleed" aria-labelledby="hs-end-title">
        <div data-reveal="">
          <h2 id="hs-end-title">Start your farming journey <em>today.</em></h2>
          <p>Expert guidance, genuine products, and reliable doorstep delivery, all in one place.</p>
          <div className="hs-actions">
            <Link className="hs-button is-light" to="/farmers">Get solutions <Arrow /></Link>
            <Link className="hs-button is-outline" to="/about">Know more</Link>
          </div>
        </div>
      </section>

      <footer className="hs-footer hs-bleed">
        <div className="hs-footer-grid">
          <div><p className="hs-footer-brand">AV Traders Agri Clinic</p><p>Healthy plants, prosperous farmers.</p></div>
          <div><h3>Contact</h3><p><a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE.replace('+91', '+91 ')}</a><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p></div>
          <div><h3>Address</h3><address>Kurubarahally, Tumkur road, Doddaballapura, Bengaluru Rural, Karnataka, 561203</address></div>
          <div><h3>Policies</h3><p>
            <Link to="/terms-and-conditions">Terms &amp; Conditions</Link>
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/refund-policy">Refund Policy</Link>
            <Link to="/return-policy">Return Policy</Link>
            <Link to="/shipping-policy">Shipping Policy</Link>
          </p></div>
        </div>
        <p className="hs-footer-copy">© {new Date().getFullYear()} AV Traders Agri Clinic. All rights reserved.</p>
      </footer>
    </div>
  );
}
