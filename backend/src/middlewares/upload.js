// src/middlewares/upload.js
// Centralised multer upload configurations.

import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

/* ------------------------------------------------------------------ */
/*  MIME → safe extension map                                            */
/* ------------------------------------------------------------------ */

const CHAT_ALLOWED_MIME = new Map([
  ['image/jpeg',       '.jpg'],
  ['image/png',        '.png'],
  ['image/gif',        '.gif'],
  ['image/webp',       '.webp'],
  ['video/mp4',        '.mp4'],
  ['video/webm',       '.webm'],
  ['video/quicktime',  '.mov'],
  ['audio/mpeg',       '.mp3'],
  ['audio/ogg',        '.ogg'],
  ['audio/webm',       '.webm'],
  ['audio/wav',        '.wav'],
  ['audio/mp4',        '.m4a'], // voice messages from the phone apps
  ['application/pdf',  '.pdf'],
]);

const QUOTES_ALLOWED_MIME = new Map([
  ['application/pdf', '.pdf'],
  ['image/jpeg',      '.jpg'],
  ['image/png',       '.png'],
  ['image/webp',      '.webp'],
]);

const DEALER_ALLOWED_MIME = new Map([
  ['application/pdf', '.pdf'],
  ['image/jpeg',      '.jpg'],
  ['image/png',       '.png'],
]);

/* ------------------------------------------------------------------ */
/*  Secure filename helper — UUID + MIME-derived extension              */
/* ------------------------------------------------------------------ */
function secureFilename(mimeMap, file) {
  const ext = mimeMap.get(file.mimetype) || '';
  return `${crypto.randomUUID()}${ext}`;
}

/* ------------------------------------------------------------------ */
/*  Chat / message media upload                                          */
/* ------------------------------------------------------------------ */

const mediaDir = path.join(process.cwd(), 'uploads', 'images');
fs.mkdirSync(mediaDir, { recursive: true });

const chatStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, mediaDir),
  filename: (_req, file, cb) => cb(null, secureFilename(CHAT_ALLOWED_MIME, file)),
});

export const chatUpload = multer({
  storage: chatStorage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (_req, file, cb) => {
    if (!CHAT_ALLOWED_MIME.has(file.mimetype)) {
      return cb(Object.assign(new Error('File type not allowed'), { status: 400 }));
    }
    cb(null, true);
  },
});

/* ------------------------------------------------------------------ */
/*  Quotation file upload                                                */
/* ------------------------------------------------------------------ */

const qdir = path.join(process.cwd(), 'uploads', 'quotes');
fs.mkdirSync(qdir, { recursive: true });

const quotesStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, qdir),
  filename: (_req, file, cb) => cb(null, secureFilename(QUOTES_ALLOWED_MIME, file)),
});

export const quotesUpload = multer({
  storage: quotesStorage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (_req, file, cb) => {
    if (!QUOTES_ALLOWED_MIME.has(file.mimetype)) {
      return cb(Object.assign(new Error('Only PDF and image files are allowed'), { status: 400 }));
    }
    cb(null, true);
  },
});

/* ------------------------------------------------------------------ */
/*  Dealer private document upload                                       */
/* ------------------------------------------------------------------ */

const PRIVATE_UPLOAD_ROOT =
  process.env.PRIVATE_UPLOAD_ROOT || path.join(process.cwd(), 'uploads_private');
const DOCS_DIR = path.join(PRIVATE_UPLOAD_ROOT, 'dealer_docs');
fs.mkdirSync(DOCS_DIR, { recursive: true });

const dealerDocStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DOCS_DIR),
  filename: (_req, file, cb) => cb(null, secureFilename(DEALER_ALLOWED_MIME, file)),
});

export const dealerDocUpload = multer({
  storage: dealerDocStorage,
  limits: { fileSize: 8 * 1024 * 1024, files: 2 }, // 8 MB, max 2 files
  fileFilter: (_req, file, cb) => {
    if (!DEALER_ALLOWED_MIME.has(file.mimetype)) {
      return cb(Object.assign(new Error('Only PDF, JPG and PNG files are allowed'), { status: 400 }));
    }
    cb(null, true);
  },
});

export { DOCS_DIR, PRIVATE_UPLOAD_ROOT };

const priceDir = path.join(PRIVATE_UPLOAD_ROOT, 'price_lists');
fs.mkdirSync(priceDir, { recursive: true });
export const priceListUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, priceDir),
    filename: (_req, _file, cb) => cb(null, `${crypto.randomUUID()}.xlsx`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(/\.xlsx$/i.test(file.originalname) ? null : Object.assign(new Error('Only .xlsx Excel workbooks are allowed'), { status: 400 }), /\.xlsx$/i.test(file.originalname)),
});

/* ------------------------------------------------------------------ */
/*  Announcement image upload                                            */
/* ------------------------------------------------------------------ */

const ANNOUNCEMENT_ALLOWED_MIME = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png',  '.png'],
  ['image/webp', '.webp'],
  ['image/gif',  '.gif'],
]);

const announcementDir = path.join(process.cwd(), 'uploads', 'announcements');
fs.mkdirSync(announcementDir, { recursive: true });

const announcementStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, announcementDir),
  filename:    (_req, file, cb) => cb(null, secureFilename(ANNOUNCEMENT_ALLOWED_MIME, file)),
});

export const announcementUpload = multer({
  storage: announcementStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    if (!ANNOUNCEMENT_ALLOWED_MIME.has(file.mimetype)) {
      return cb(Object.assign(new Error('Only image files are allowed (jpg, png, webp, gif)'), { status: 400 }));
    }
    cb(null, true);
  },
});

/* ------------------------------------------------------------------ */
/*  Ebook upload: PDF is private, cover image is public                  */
/* ------------------------------------------------------------------ */

export const EBOOK_DIR = path.join(PRIVATE_UPLOAD_ROOT, 'ebooks');
const ebookCoverDir = path.join(process.cwd(), 'uploads', 'ebook-covers');
fs.mkdirSync(EBOOK_DIR, { recursive: true });
fs.mkdirSync(ebookCoverDir, { recursive: true });

const EBOOK_MIME = {
  pdf: new Map([['application/pdf', '.pdf']]),
  pdf_kn: new Map([['application/pdf', '.pdf']]),
  cover: new Map([['image/jpeg', '.jpg'], ['image/png', '.png'], ['image/webp', '.webp']]),
};

const ebookFields = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => cb(null, file.fieldname === 'cover' ? ebookCoverDir : EBOOK_DIR),
    filename: (_req, file, cb) => cb(null, secureFilename(EBOOK_MIME[file.fieldname], file)),
  }),
  limits: { fileSize: 45 * 1024 * 1024, files: 3 }, // nginx allows 50 MB per request
  fileFilter: (_req, file, cb) => {
    if (EBOOK_MIME[file.fieldname]?.has(file.mimetype)) return cb(null, true);
    cb(Object.assign(new Error('Upload the book as a PDF and the cover as JPG, PNG or WebP'), { status: 400 }));
  },
}).fields([{ name: 'pdf', maxCount: 1 }, { name: 'pdf_kn', maxCount: 1 }, { name: 'cover', maxCount: 1 }]);

export function ebookUpload(req, res, next) {
  ebookFields(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return next(Object.assign(new Error('Files must be 45 MB or smaller'), { status: 400 }));
    next(err);
  });
}
