import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { X, Camera, AlertCircle, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { resolveImageUrl } from '../../utils/imageUrl';

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const AVATAR_MAX_SIZE = 2 * 1024 * 1024; // 2MB
const BIO_MAX = 200;

// Thành viên 2: Modal chỉnh sửa thông tin cá nhân (họ tên, giới thiệu, ảnh đại diện)
export const EditProfileModal = ({ open, onClose, onSaved }) => {
  const { user, token, updateUser } = useAuth();
  const fileInputRef = useRef(null);

  // Modal được mount lại mỗi lần mở (ProfilePage chỉ render khi đang sửa) nên khởi tạo trực tiếp từ user
  const [form, setForm] = useState(() => ({ name: user?.name || '', bio: user?.bio || '' }));
  const [avatarFile, setAvatarFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  // Xem trước ảnh bằng URL.createObjectURL ...
  const preview = useMemo(() => (avatarFile ? URL.createObjectURL(avatarFile) : ''), [avatarFile]);

  // ... và thu hồi URL khi đổi ảnh / đóng modal để tránh rò rỉ bộ nhớ
  useEffect(() => {
    if (!preview) return undefined;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  // Đóng modal bằng phím Esc
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open || !user) return null;

  const validate = () => {
    const found = {};
    if (!form.name.trim()) found.name = 'Họ và tên không được để trống';
    else if (form.name.trim().length > 50) found.name = 'Họ và tên tối đa 50 ký tự';
    if (form.bio.length > BIO_MAX) found.bio = `Phần giới thiệu tối đa ${BIO_MAX} ký tự`;
    return found;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handlePickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, avatar: 'Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF' }));
      return;
    }
    if (file.size > AVATAR_MAX_SIZE) {
      setErrors((prev) => ({ ...prev, avatar: 'Ảnh đại diện tối đa 2MB' }));
      return;
    }
    setErrors((prev) => ({ ...prev, avatar: undefined }));
    setAvatarFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    setServerError('');
    if (Object.values(found).some(Boolean)) return;

    const formData = new FormData();
    formData.append('name', form.name.trim());
    formData.append('bio', form.bio.trim());
    if (avatarFile) formData.append('avatar', avatarFile);

    try {
      setSaving(true);
      const res = await axios.put('/api/users/profile', formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const updated = res.data.data;
      updateUser({ name: updated.name, bio: updated.bio, avatar: updated.avatar });
      if (onSaved) onSaved(updated);
      onClose();
    } catch (err) {
      setServerError(err.response?.data?.message || 'Cập nhật thất bại, vui lòng thử lại');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-sm focus:bg-white focus:ring-2 focus:outline-hidden transition-all ${
      hasError
        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
        : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20'
    }`;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-profile-title"
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-6"
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="edit-profile-title" className="text-lg font-bold text-slate-900">Chỉnh sửa trang cá nhân</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Ảnh đại diện */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <img
                src={preview || resolveImageUrl(user.avatar) || DEFAULT_AVATAR}
                alt={user.name}
                className="w-20 h-20 rounded-full object-cover ring-4 ring-emerald-500/20"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
                className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-emerald-600 text-white shadow-md hover:bg-emerald-700"
                aria-label="Đổi ảnh đại diện"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-xs space-y-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
                className="font-semibold text-emerald-600 hover:underline"
              >
                Chọn ảnh mới
              </button>
              {avatarFile && (
                <button
                  type="button"
                  onClick={() => setAvatarFile(null)}
                  className="block text-slate-500 hover:underline"
                >
                  Bỏ ảnh vừa chọn
                </button>
              )}
              <p className="text-slate-400">JPG, PNG, WEBP, GIF · tối đa 2MB</p>
              {errors.avatar && <p className="text-rose-600">{errors.avatar}</p>}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              onChange={handlePickFile}
            />
          </div>

          <div>
            <label htmlFor="edit-name" className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên</label>
            <input
              id="edit-name"
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              disabled={saving}
              className={inputClass(errors.name)}
            />
            {errors.name && <p className="mt-1 text-[11px] text-rose-600">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="edit-bio" className="block text-xs font-semibold text-slate-700 mb-1">Giới thiệu bản thân</label>
            <textarea
              id="edit-bio"
              name="bio"
              rows={3}
              value={form.bio}
              onChange={handleChange}
              disabled={saving}
              placeholder="Vài dòng về bạn và những chuyến đi..."
              className={`${inputClass(errors.bio)} resize-none`}
            />
            <div className="flex justify-between mt-1 text-[11px]">
              <span className="text-rose-600">{errors.bio}</span>
              <span className={form.bio.length > BIO_MAX ? 'text-rose-600' : 'text-slate-400'}>
                {form.bio.length}/{BIO_MAX}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/30 flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <Save className="w-4 h-4" />
              )}
              Lưu thay đổi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProfileModal;
