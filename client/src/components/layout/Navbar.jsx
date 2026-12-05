import { useState, useEffect, useRef } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Compass, PlusCircle, MapPin, User as UserIcon, LogOut, Search, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { resolveImageUrl } from '../../utils/imageUrl';
import NotificationBell from '../notifications/NotificationBell';

export const Navbar = ({ searchTerm, onSearchChange, onSearchSubmit }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchBoxRef = useRef(null);

  // Debounce gợi ý điểm đến khi gõ
  useEffect(() => {
    const q = (searchTerm || '').trim();
    if (!q) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timerId = setTimeout(async () => {
      try {
        const res = await axios.get(`/api/posts/locations/suggest?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        setSuggestions(res.data.data || []);
      } catch (err) {
        if (!axios.isCancel(err)) console.warn('[Suggest Error]', err);
      }
    }, 250);
    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [searchTerm]);

  // Đóng dropdown khi click ra ngoài hoặc nhấn Esc
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowSuggestions(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectSuggestion = (name) => {
    setShowSuggestions(false);
    onSearchChange?.('');
    navigate(`/?location=${encodeURIComponent(name)}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-emerald-50 text-emerald-600 font-semibold shadow-xs'
        : 'text-slate-600 hover:text-emerald-600 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2 group flex-shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
            <Compass className="w-6 h-6 animate-spin-slow" />
          </div>
          <div>
            <span className="text-xl font-bold bg-gradient-to-r from-emerald-700 to-teal-600 bg-clip-text text-transparent">
              TravelGram
            </span>
            <span className="hidden sm:inline-block text-xs font-semibold px-1.5 py-0.5 ml-1.5 bg-emerald-100 text-emerald-800 rounded-md">
              Nhật ký du lịch
            </span>
          </div>
        </Link>

        {/* Global Search Bar với gợi ý điểm đến */}
        <form
          ref={searchBoxRef}
          onSubmit={(e) => { e.preventDefault(); setShowSuggestions(false); onSearchSubmit?.(); }}
          className="hidden md:flex flex-1 max-w-md relative"
        >
          <input
            type="text"
            value={searchTerm || ''}
            onChange={(e) => onSearchChange?.(e.target.value)}
            onFocus={() => setShowSuggestions(true)}
            placeholder="Tìm địa điểm, tiêu đề hoặc #hashtag..."
            className="w-full pl-10 pr-4 py-2 bg-slate-100 border border-transparent rounded-full text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden transition-all"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />

          {/* Dropdown gợi ý điểm đến */}
          {showSuggestions && (searchTerm || '').trim() && suggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden z-50">
              <p className="px-4 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Điểm đến gợi ý
              </p>
              {suggestions.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => handleSelectSuggestion(s.name)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-emerald-50 transition-colors"
                >
                  <span className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800 truncate">{s.name}</span>
                    <span className="block text-xs text-slate-400">
                      {s.postCount > 0 ? `${s.postCount} bài viết` : 'Điểm đến mới'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Navigation Items */}
        <nav className="flex items-center gap-1 sm:gap-2">
          <NavLink to="/" end className={navLinkClass}>
            <Compass className="w-4 h-4" />
            <span className="hidden sm:inline">Bảng tin</span>
          </NavLink>

          <NavLink to="/map" className={navLinkClass}>
            <MapPin className="w-4 h-4" />
            <span className="hidden sm:inline">Bản đồ</span>
          </NavLink>

          {isAuthenticated && (
            <NavLink to="/create-post" className={navLinkClass}>
              <PlusCircle className="w-4 h-4 text-emerald-600" />
              <span className="hidden sm:inline font-semibold text-emerald-600">Đăng bài</span>
            </NavLink>
          )}

          {isAuthenticated && user?.role === 'admin' && (
            <NavLink to="/admin" className={navLinkClass}>
              <Shield className="w-4 h-4 text-indigo-600" />
              <span className="hidden sm:inline">Quản trị</span>
            </NavLink>
          )}

          {/* User actions */}
          {isAuthenticated ? (
            <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
              {/* Notification bell with 30s polling + realtime */}
              {isAuthenticated && <NotificationBell />}

              {/* Profile avatar link */}
              <Link
                to={`/profile/${user._id}`}
                className="flex items-center gap-2 p-1 pl-1.5 rounded-full hover:bg-slate-100 transition-colors"
                title="Trang cá nhân"
              >
                <img
                  src={resolveImageUrl(user.avatar) || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'}
                  alt={user.name}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-emerald-500/30"
                />
                <span className="hidden lg:inline text-sm font-semibold text-slate-700 max-w-[100px] truncate">
                  {user.name}
                </span>
              </Link>

              {/* Logout button */}
              <button
                onClick={handleLogout}
                className="p-2 rounded-full hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                title="Đăng xuất"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-2">
              <Link
                to="/login"
                className="px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:text-emerald-600 transition-colors"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="px-4 py-1.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm shadow-emerald-600/30 transition-all hover:scale-[1.02]"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
