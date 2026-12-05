// Ảnh lưu trên server có đường dẫn tương đối /uploads/...
// Khi client chạy trên Vercel, cần gắn domain của API server (Render) vào trước.
// Ảnh ngoài (https://...) và blob preview giữ nguyên.
const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/api\/?$/, '');

export const resolveImageUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (url.startsWith('/uploads/')) return API_BASE + url;
  return url;
};

export default resolveImageUrl;
