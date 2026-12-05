import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, Users, UserCheck } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { resolveImageUrl } from '../../utils/imageUrl';

// Popup danh sách Người theo dõi / Đang theo dõi
// Đóng khi bấm X, bấm ra ngoài khung hoặc nhấn Esc
export const FollowListModal = ({ userId, type, onClose }) => {
  const { token, user: currentUser } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isFollowers = type === 'followers';

  useEffect(() => {
    const fetchList = async () => {
      try {
        setLoading(true);
        setError('');
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await axios.get(`/api/users/${userId}/${isFollowers ? 'followers' : 'following'}`, { headers });
        setList(res.data.data || []);
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải danh sách');
      } finally {
        setLoading(false);
      }
    };
    fetchList();
  }, [userId, isFollowers, token]);

  // Đóng bằng phím Esc
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            {isFollowers ? <Users className="w-4 h-4 text-emerald-600" /> : <UserCheck className="w-4 h-4 text-emerald-600" />}
            {isFollowers ? 'Người theo dõi' : 'Đang theo dõi'}
            <span className="text-slate-400 font-semibold">({list.length})</span>
          </h3>
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-80 overflow-y-auto">
          {loading ? (
            <p className="px-5 py-8 text-center text-xs text-slate-400">Đang tải danh sách...</p>
          ) : error ? (
            <p className="px-5 py-8 text-center text-xs text-rose-500">{error}</p>
          ) : list.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-400">
              {isFollowers ? 'Chưa có ai theo dõi người dùng này.' : 'Người dùng này chưa theo dõi ai.'}
            </p>
          ) : (
            list.map((u) => (
              <Link
                key={u._id}
                to={`/profile/${u._id}`}
                onClick={onClose}
                className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors"
              >
                <img
                  src={resolveImageUrl(u.avatar) || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'}
                  alt={u.name}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-100"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{u.name}</p>
                  <p className="text-xs text-slate-400 truncate">@{u.username}</p>
                </div>
                {currentUser && currentUser._id !== u._id && u.isFollowing && (
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    Đang theo dõi
                  </span>
                )}
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default FollowListModal;
