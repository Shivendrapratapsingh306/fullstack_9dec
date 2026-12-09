const multer = require('multer');
const { AppError } = require('../utils/apiResponse');

const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 3 * 1024 * 1024, // 3MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new AppError('INVALID_FILE_TYPE', 'Only JPEG, PNG, or WEBP images are allowed.', 400));
    }
    return cb(null, true);
  },
});

module.exports = { uploadPhoto };
