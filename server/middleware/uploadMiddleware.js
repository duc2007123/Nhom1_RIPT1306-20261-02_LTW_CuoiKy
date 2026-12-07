import multer from 'multer';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';

// Cấu hình Cloudinary trong hàm (lazy) — vì ESM import chạy TRƯỚC dotenv.config()
// trong server.js, cấu hình top-level sẽ đọc env trước khi .env được nạp
const ensureCloudinary = () => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
};

// Multer dùng memoryStorage: giữ file trong buffer rồi đẩy lên Cloudinary,
// thay vì lưu vào đĩa (tránh mất ảnh khi redeploy trên Render)
const storage = multer.memoryStorage();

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

// Đẩy 1 buffer lên Cloudinary, trả về URL bảo mật
const uploadBuffer = (buffer, originalname, folder) =>
  new Promise((resolve, reject) => {
    ensureCloudinary();
    const ext = path.extname(originalname || '').toLowerCase().replace('.', '') || 'jpg';
    const stream = cloudinary.uploader.upload_stream(
      { folder: `travelgram/${folder}`, resource_type: 'image', format: ext },
      (error, result) => {
        if (error || !result) return reject(error || new Error('Upload Cloudinary thất bại'));
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });

// Middleware chung: upload mọi file đã parse bởi Multer lên Cloudinary
export const cloudifyUploads = async (req, res, next) => {
  try {
    const files = req.files || (req.file ? [req.file] : []);
    for (const file of files) {
      if (file.buffer) {
        const folder = req.file && !req.files ? 'avatars' : 'posts';
        file.cloudinaryUrl = await uploadBuffer(file.buffer, file.originalname, folder);
      }
    }
    next();
  } catch (error) {
    console.error('[Cloudinary Error]:', error.message);
    res.status(500).json({ success: false, message: `Không thể tải ảnh lên: ${error.message}` });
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
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'Ảnh đại diện tối đa 2MB' });
      }
      return res.status(400).json({ success: false, message: err.message || 'Upload ảnh đại diện thất bại' });
    }
    // Multer parse xong -> đẩy buffer lên Cloudinary rồi mới vào controller
    cloudifyUploads(req, res, next);
  });
};
