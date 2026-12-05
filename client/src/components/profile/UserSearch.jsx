import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { useDebounce } from '../../hooks/useDebounce';
import { useFetch } from '../../hooks/useFetch';
import { resolveImageUrl } from '../../utils/imageUrl';

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';

/**
 * Thành viên 2: Ô tìm thành viên theo tên / username.
 * Dùng useDebounce (chờ người dùng ngừng gõ 400ms) + useFetch (gọi API, tự hủy request cũ).
 */
export const UserSearch = () => {
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  const debouncedKeyword = useDebounce(keyword.trim(), 400);
  const { data, loading, error } = useFetch(debouncedKeyword ? '/api/users/search' : null, {
    params: { q: debouncedKeyword }
  });
  const users = debouncedKeyword && Array.isArray(data) ? data : [];

  // Đóng danh sách khi bấm ra ngoài
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={boxRef} className="relative w-full sm:max-w-xs">
      <input
        type="search"
        value={keyword}
        onChange={(e) => {
          setKeyword(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Tìm thành viên khác..."
        className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden transition-all"
      />
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

      {open && debouncedKeyword && (
        <div className="absolute left-0 right-0 top-full mt-1 z-[1100] bg-white border border-slate-200 rounded-xl shadow-lg max-h-72 overflow-auto py-1">
          {loading && <p className="px-3 py-2 text-xs text-slate-400">Đang tìm...</p>}
          {!loading && error && <p className="px-3 py-2 text-xs text-rose-500">{error}</p>}
          {!loading && !error && users.length === 0 && (
            <p className="px-3 py-2 text-xs text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Không tìm thấy thành viên phù hợp
            </p>
          )}
          {!loading &&
            users.map((u) => (
              <Link
                key={u._id}
                to={`/profile/${u._id}`}
                onClick={() => {
                  setOpen(false);
                  setKeyword('');
                }}
                className="flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50"
              >
                <img src={resolveImageUrl(u.avatar) || DEFAULT_AVATAR} alt={u.name} className="w-8 h-8 rounded-full object-cover" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{u.name}</p>
                  <p className="text-[11px] text-slate-400 truncate">@{u.username}</p>
                </div>
              </Link>
            ))}
        </div>
      )}
    </div>
  );
};

export default UserSearch;
