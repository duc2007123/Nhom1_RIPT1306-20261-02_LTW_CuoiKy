import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure uploads directory exists in server/uploads
export const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Storage configuration
const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, uploadDir);
  },
  filename(req, file, cb) {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `travel-${uniqueSuffix}${ext}`);
  }
});

// File validation: format & size check
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|webp|gif/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(new Error('Chỉ chấp nhận các định dạng ảnh hợp lệ: JPEG, JPG, PNG, WEBP, GIF'), false);
  }
};

export const uploadPostImages = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB per image
    files: 6 // Max 6 images as required by Topic 5
  },
  fileFilter
});

// Thành viên 2: upload 1 ảnh đại diện (field "avatar"), tối đa 2MB, kiểm tra định dạng ở server
const avatarMulter = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1
  },
  fileFilter
});

export const uploadAvatar = (req, res, next) => {
  avatarMulter.single('avatar')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ success: false, message: 'Ảnh đại diện tối đa 2MB' });
    }
    return res.status(400).json({ success: false, message: err.message || 'Upload ảnh đại diện thất bại' });
  });
};
