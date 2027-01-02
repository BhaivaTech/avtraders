// What must be right before a quotation, tracking details or an ebook is sent.
// The server checks it again; this tells the admin before a long upload. No React here.

const MB = 1024 * 1024;
export const PDF = ['application/pdf'];
export const QUOTE_TYPES = [...PDF, 'image/jpeg', 'image/png', 'image/webp'];
export const TRACK_LINK = 'https://www.vrlgroup.in/Tracking/TrackShipment';
export const EDITIONS = [['pdf_kn', 'Kannada', 'pdf_kn_name'], ['pdf', 'English', 'pdf_name']];
export const STATUSES = [['coming_soon', 'Coming soon'], ['published', 'On sale'], ['hidden', 'Hidden']];

/** Keeps digits and the decimal point: "₹1,250.50" becomes "1250.50". */
export const cleanAmount = (text) => text.replace(/[^\d.]/g, '');
const isAmount = (text) => /^\d+(\.\d{1,2})?$/.test(text);

export const fileSize = (bytes) => (bytes < MB / 10 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(1)} MB`);

/** The phone changes spaces and Kannada letters in file names to codes like %20, so use plain ones. */
export function plainName(name, fallback) {
  const base = String(name || '').replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const ending = String(name || '').match(/\.([A-Za-z0-9]{1,5})$/)?.[1].toLowerCase() || 'pdf';
  return `${/[A-Za-z0-9]/.test(base) ? base.slice(0, 100) : fallback}.${ending}`;
}

export function quotationProblem({ amount, file }) {
  if (!isAmount(amount) || Number(amount) <= 0) return 'Enter the amount in rupees, for example 1250.';
  if (Number(amount) > 1000000) return 'The amount can be ₹10,00,000 at most.';
  if (!file) return 'Choose the quotation: a PDF or a photo.';
  if (!QUOTE_TYPES.includes(file.type)) return 'This type of file cannot be sent. Choose a PDF, JPG, PNG or WebP file.';
  if (file.size > 15 * MB) return `This file is ${fileSize(file.size)}. It can be 15 MB at most.`;
  return '';
}

export function trackingProblem({ number, link }) {
  if (!number.trim()) return 'Enter the LR or tracking number.';
  if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(link.trim())) return 'Enter the full tracking link, starting with https://';
  return '';
}

/** `files`: newly chosen ones by name (pdf_kn, pdf, cover). `book`: what is saved now, or {} for a new one. */
export function ebookProblem(form, files, book) {
  if (!form.crop.trim()) return 'Enter the crop.';
  if (!form.title.trim()) return 'Enter the title.';
  if (form.price && !isAmount(form.price)) return 'Enter the price in rupees, for example 199.';
  if (Number(form.price) > 100000) return 'The price can be ₹1,00,000 at most.';
  for (const [key, language] of EDITIONS) {
    if (files[key] && !PDF.includes(files[key].type)) return `The ${language} file is not a PDF.`;
  }
  if (!files.cover && !book.cover) return 'Choose a cover picture.';
  if (form.status === 'published') {
    if (!EDITIONS.some(([key, , saved]) => files[key] || book[saved])) return 'Add the Kannada or English PDF before putting this ebook on sale.';
    if (!(Number(form.price) >= 1)) return 'Set a price of at least ₹1 before putting this ebook on sale.';
  }
  const total = Object.values(files).reduce((sum, f) => sum + (f?.size || 0), 0);
  if (total > 45 * MB) return `These files are ${fileSize(total)} together. The limit is 45 MB. Save one PDF first, then edit the ebook and add the other.`;
  return '';
}
