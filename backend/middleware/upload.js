/**
 * ============================================================
 * SmartLearn LMS - File Upload Middleware (Multer)
 * ============================================================
 *
 * Handles:
 * - General course asset uploads -> `backend/uploads/`
 * - Raw lesson video uploads    -> `backend/media/`
 */

const fs = require('fs');
const multer = require('multer');
const path = require('path');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const MEDIA_DIR = path.join(__dirname, '..', 'media');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(MEDIA_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = {
  images: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
  pdfs: ['application/pdf'],
  videos: [
    'video/mp4',
    'video/mpeg',
    'video/webm',
    'video/ogg',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-matroska',
    'video/3gpp',
  ],
  documents: [
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/vtt',
    'application/x-subrip',
  ],
};

const ALL_ALLOWED_TYPES = [
  ...ALLOWED_MIME_TYPES.images,
  ...ALLOWED_MIME_TYPES.pdfs,
  ...ALLOWED_MIME_TYPES.videos,
  ...ALLOWED_MIME_TYPES.documents,
];

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.mkv', '.avi', '.m4v', '.ogv', '.ogg']);

const createStorage = (targetDir) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      fs.mkdirSync(targetDir, { recursive: true });
      cb(null, targetDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeField = String(file.fieldname || 'file').replace(/[^a-zA-Z0-9_-]/g, '');
      cb(null, `${safeField}-${uniqueSuffix}${ext}`);
    },
  });

const generalFileFilter = (req, file, cb) => {
  if (ALL_ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `File type '${file.mimetype}' is not supported. Allowed types: images, PDFs, videos, and documents.`
      ),
      false
    );
  }
};

const videoFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ALLOWED_MIME_TYPES.videos.includes(file.mimetype) || VIDEO_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `Unsupported video format '${file.mimetype || ext}'. Upload MP4, WebM, MOV, MKV, AVI, or OGV.`
      ),
      false
    );
  }
};

const maxFileSize = parseInt(process.env.MAX_FILE_SIZE, 10) || 52428800;
const maxVideoFileSize = parseInt(process.env.MAX_VIDEO_FILE_SIZE, 10) || 524288000; // 500 MB

const upload = multer({
  storage: createStorage(UPLOADS_DIR),
  fileFilter: generalFileFilter,
  limits: { fileSize: maxFileSize },
});

const uploadMediaVideo = multer({
  storage: createStorage(MEDIA_DIR),
  fileFilter: videoFileFilter,
  limits: { fileSize: maxVideoFileSize },
});

upload.uploadMediaVideo = uploadMediaVideo;
upload.MEDIA_DIR = MEDIA_DIR;
upload.UPLOADS_DIR = UPLOADS_DIR;

module.exports = upload;
