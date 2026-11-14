/**
 * ============================================================
 * SmartLearn LMS - File Upload Middleware (Multer)
 * ============================================================
 * 
 * This module configures Multer for handling multipart/form-data
 * file uploads. It provides:
 * 
 * 1. Disk storage configuration — saves files to the `uploads/`
 *    directory with unique filenames.
 * 2. File filter — restricts uploads to allowed MIME types
 *    (images, PDFs, videos, documents).
 * 3. Size limit — enforces a maximum file size from env config.
 * 4. Pre-configured Multer instances for common use cases.
 * 
 * @module middleware/upload
 */

const multer = require('multer');
const path = require('path');

/* -------------------------------------------------------
 * Allowed MIME types organized by category.
 * This makes it easy to add/remove types in the future.
 * ------------------------------------------------------- */
const ALLOWED_MIME_TYPES = {
  /** Common image formats for avatars, thumbnails, etc. */
  images: [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
  ],

  /** PDF documents for course materials */
  pdfs: [
    'application/pdf',
  ],

  /** Video files for lesson content */
  videos: [
    'video/mp4',
    'video/mpeg',
    'video/webm',
    'video/quicktime', // .mov
    'video/x-msvideo',  // .avi
  ],

  /** Office / text documents */
  documents: [
    'application/msword',                                                          // .doc
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',     // .docx
    'application/vnd.ms-powerpoint',                                               // .ppt
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',  // .pptx
    'application/vnd.ms-excel',                                                    // .xls
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',          // .xlsx
    'text/plain',                                                                   // .txt
  ],
};

/**
 * Flatten all allowed MIME types into a single array for
 * easy lookup in the file filter function.
 * @type {string[]}
 */
const ALL_ALLOWED_TYPES = [
  ...ALLOWED_MIME_TYPES.images,
  ...ALLOWED_MIME_TYPES.pdfs,
  ...ALLOWED_MIME_TYPES.videos,
  ...ALLOWED_MIME_TYPES.documents,
];

/* -------------------------------------------------------
 * Multer Disk Storage Configuration
 * 
 * Files are saved to the `uploads/` directory at the project
 * root. Each filename is made unique by prepending the field
 * name and a timestamp, then appending the original extension.
 * ------------------------------------------------------- */
const storage = multer.diskStorage({
  /**
   * Determines the destination folder for uploaded files.
   * 
   * @param {import('express').Request} req - Express request
   * @param {Express.Multer.File} file - The uploaded file object
   * @param {function} cb - Callback: cb(error, destinationPath)
   */
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads'));
  },

  /**
   * Generates a unique filename for each uploaded file.
   * Format: <fieldname>-<timestamp>-<random>.<extension>
   * 
   * @param {import('express').Request} req - Express request
   * @param {Express.Multer.File} file - The uploaded file object
   * @param {function} cb - Callback: cb(error, filename)
   */
  filename: (req, file, cb) => {
    // Generate a unique suffix using timestamp + random number
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;

    // Extract the file extension from the original name
    const ext = path.extname(file.originalname);

    // Compose the final filename
    const filename = `${file.fieldname}-${uniqueSuffix}${ext}`;

    cb(null, filename);
  },
});

/**
 * File filter function that validates uploaded files against
 * the list of allowed MIME types. Rejects files that don't
 * match any allowed type.
 * 
 * @param {import('express').Request} req - Express request
 * @param {Express.Multer.File} file - The uploaded file object
 * @param {function} cb - Callback: cb(error, acceptFile)
 */
const fileFilter = (req, file, cb) => {
  if (ALL_ALLOWED_TYPES.includes(file.mimetype)) {
    // Accept the file
    cb(null, true);
  } else {
    // Reject the file with a descriptive error message
    cb(
      new Error(
        `File type '${file.mimetype}' is not supported. ` +
        `Allowed types: images (JPEG, PNG, GIF, WebP, SVG), ` +
        `PDFs, videos (MP4, WebM, MOV), and documents (DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT).`
      ),
      false
    );
  }
};

/* -------------------------------------------------------
 * Maximum file size from environment variable.
 * Defaults to 50 MB (52428800 bytes) if not set.
 * ------------------------------------------------------- */
const maxFileSize = parseInt(process.env.MAX_FILE_SIZE, 10) || 52428800;

/* -------------------------------------------------------
 * Configured Multer Instance
 * 
 * This is the primary upload handler. Use it in routes like:
 *   router.post('/upload', upload.single('file'), handler);
 *   router.post('/gallery', upload.array('images', 5), handler);
 * ------------------------------------------------------- */
const upload = multer({
  storage,
  fileFilter,
  limits: {
    /** Maximum file size in bytes */
    fileSize: maxFileSize,
  },
});

module.exports = upload;
