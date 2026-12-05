import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, MapPin, DollarSign, Calendar, Lock, Globe, Trash2, Edit3, Share2, ChevronLeft, ChevronRight, X, Flag } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import CommentSection from '../comments/CommentSection';
import { resolveImageUrl } from '../../utils/imageUrl';
import { ReportModal } from './ReportModal';

export const PostCard = ({ post, onPostDeleted }) => {
  const { user, token, isAuthenticated } = useAuth();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const isPostAuthor = (post.author?._id || post.author)?.toString() === user?._id?.toString();

  // Optimistic State for Like
  const [isLiked, setIsLiked] = useState(post.isLiked || false);
  const [likesCount, setLikesCount] = useState(post.likesCount || (post.likes ? post.likes.length : 0));
  const [isLiking, setIsLiking] = useState(false);

  // Comments section toggle
  const [showComments, setShowComments] = useState(false);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);

  // Image lightbox / active image index
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Format currency with useMemo for performance (Requirement: useMemo ở chỗ có lý do)
  const formattedCost = useMemo(() => {
    if (!post.cost) return null;
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(post.cost);
  }, [post.cost]);

  // Format date
  const formattedDate = useMemo(() => {
    if (!post.travelDate) return null;
    return new Date(post.travelDate).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }, [post.travelDate]);

  // Optimistic Update Like Handler (Requirement Topic 5)
  const handleLikeToggle = async () => {
    if (!isAuthenticated) {
      alert('Vui lòng đăng nhập để thích bài viết này');
      return;
    }
    if (isLiking) return;

    // Snapshot previous state for rollback
    const previousIsLiked = isLiked;
    const previousLikesCount = likesCount;

    // 1. Optimistic Update immediately on UI
    setIsLiked(!previousIsLiked);
    setLikesCount(previousIsLiked ? previousLikesCount - 1 : previousLikesCount + 1);
    setIsLiking(true);

    try {
      // 2. Call backend API
      const res = await axios.post(
        `/api/posts/${post._id}/like`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      // Synchronize with server response
      setIsLiked(res.data.isLiked);
      setLikesCount(res.data.likesCount);
    } catch (err) {
      // 3. Rollback on failure! (Requirement: "API lỗi thì hoàn tác")
      console.error('[Like Error] Rollback optimistic update:', err);
      setIsLiked(previousIsLiked);
      setLikesCount(previousLikesCount);
      alert('Không thể cập nhật lượt thích. Đã hoàn tác.');
    } finally {
      setIsLiking(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bài viết này không?')) return;
    try {
      await axios.delete(`/api/posts/${post._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (onPostDeleted) onPostDeleted(post._id);
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi khi xóa bài viết');
    }
  };

  const isAuthor = user && (user._id === post.author?._id || user._id === post.author);
  const isAdmin = user?.role === 'admin';

  return (
    <article className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden transition-all hover:shadow-md">
      {/* Header */}
      <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
        <Link to={`/profile/${post.author?._id}`} className="flex items-center gap-3 group">
          <img
            src={resolveImageUrl(post.author?.avatar) || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'}
            alt={post.author?.name}
            className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/20 group-hover:ring-emerald-500 transition-all"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
                {post.author?.name || 'Thành viên'}
              </h2>
              {post.author?.role === 'admin' && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 bg-indigo-100 text-indigo-700 rounded-md">
                  Admin
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">@{post.author?.username || 'user'}</p>
          </div>
        </Link>

        {/* Visibility Badge & Actions */}
        <div className="flex items-center gap-2">
          {post.visibility === 'followers' ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60">
              <Lock className="w-3 h-3" /> Chỉ người theo dõi
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              <Globe className="w-3 h-3" /> Công khai
            </span>
          )}

          {(isAuthor || isAdmin) && (
            <Link
              to={`/edit-post/${post._id}`}
              className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-emerald-50 transition-colors"
              title="Chỉnh sửa bài viết"
              aria-label="Chỉnh sửa bài viết"
            >
              <Edit3 className="w-4 h-4" />
            </Link>
          )}

          {(isAuthor || isAdmin) && (
            <button
              onClick={handleDelete}
              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
              title="Xóa bài viết"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Image Banner / Carousel */}
      {post.images && post.images.length > 0 && (
        <div className="relative bg-slate-900 aspect-video sm:aspect-[16/10] overflow-hidden group/carousel">
          <img
            src={resolveImageUrl(post.images[activeImageIndex])}
            alt={post.title}
            onClick={() => setLightboxOpen(true)}
            className="w-full h-full object-cover cursor-zoom-in"
          />

          {/* Mũi tên trái / phải */}
          {post.images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Ảnh trước"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIndex((i) => (i - 1 + post.images.length) % post.images.length);
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 flex items-center justify-center rounded-full bg-black/45 text-white opacity-0 group-hover/carousel:opacity-100 hover:bg-black/70 transition-all"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Ảnh sau"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIndex((i) => (i + 1) % post.images.length);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 flex items-center justify-center rounded-full bg-black/45 text-white opacity-0 group-hover/carousel:opacity-100 hover:bg-black/70 transition-all"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Dots Indicator for multiple images */}
          {post.images.length > 1 && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-2.5 py-1 rounded-full">
              {post.images.map((_, idx) => (
                <button
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex(idx);
                  }}
                  className={`w-2 h-2 rounded-full transition-all ${
                    activeImageIndex === idx ? 'bg-white w-4' : 'bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          )}

          <div className="absolute top-3 right-3 bg-black/50 backdrop-blur-xs text-white text-[11px] px-2 py-1 rounded-md font-medium">
            {activeImageIndex + 1}/{post.images.length} ảnh
          </div>
        </div>
      )}

      {/* Body Content */}
      <div className="p-4 sm:p-5 space-y-3">
        <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug hover:text-emerald-700 transition-colors">
          {post.title}
        </h3>

        {/* Travel Highlights Bar (Location, Date, Cost) */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <Link
            to={`/?location=${encodeURIComponent(post.location || '')}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100 hover:text-emerald-800 transition-colors"
            title={`Xem tất cả bài viết tại ${post.location}`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {post.location}
          </Link>

          {formattedDate && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
              <Calendar className="w-3.5 h-3.5" />
              {formattedDate}
            </span>
          )}

          {formattedCost && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold">
              <DollarSign className="w-3.5 h-3.5" />
              {formattedCost}
            </span>
          )}
        </div>

        <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
          {post.content}
        </p>

        {/* Hashtags */}
        {post.hashtags && post.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {post.hashtags.map((tag, idx) => (
              <span
                key={idx}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Action Footer (Like, Comments, Share) */}
      <div className="px-4 sm:px-5 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
        <div className="flex items-center gap-4">
          {/* Optimistic Like Button */}
          <button
            onClick={handleLikeToggle}
            className={`flex items-center gap-1.5 text-sm font-semibold transition-all active:scale-95 ${
              isLiked ? 'text-rose-600' : 'text-slate-600 hover:text-rose-500'
            }`}
          >
            <Heart className={`w-5 h-5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{likesCount}</span>
          </button>

          {/* Comment toggle button */}
          <button
            onClick={() => setShowComments((prev) => !prev)}
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-emerald-600 transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>{commentsCount}</span>
          </button>
        </div>

        <button
          onClick={() => {
            navigator.clipboard.writeText(window.location.origin + `/posts/${post._id}`);
            alert('Đã sao chép liên kết bài viết!');
          }}
          className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          title="Chia sẻ liên kết"
        >
          <Share2 className="w-4 h-4" />
        </button>

        {/* Nút báo cáo — ẩn với tác giả và admin */}
        {isAuthenticated && !isPostAuthor && user?.role !== 'admin' && (
          <button
            onClick={() => setReportOpen(true)}
            className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
            title="Báo cáo bài viết"
          >
            <Flag className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 1-Level Nested Comments Section */}
      {showComments && (
        <CommentSection
          postId={post._id}
          postAuthorId={post.author?._id || post.author}
          onCommentAdded={() => setCommentsCount((c) => c + 1)}
          onCommentDeleted={(count) => setCommentsCount((c) => Math.max(0, c - count))}
        />
      )}

      {/* Popup báo cáo bài viết */}
      {reportOpen && (
        <ReportModal postId={post._id} onClose={() => setReportOpen(false)} />
      )}

      {/* Lightbox kiểu gallery: ảnh lớn giữa màn hình, caption + thumbnails bên dưới */}
      {lightboxOpen && createPortal(
        <div
          className="fixed inset-0 z-[999] bg-slate-950/70 flex flex-col items-center justify-center p-4 sm:p-6"
          onClick={() => setLightboxOpen(false)}
        >
          {/* Khung ảnh + caption */}
          <div
            className="relative w-full max-w-5xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ảnh chính */}
            <div className="relative bg-black flex items-center justify-center overflow-hidden">
              <img
                src={resolveImageUrl(post.images[activeImageIndex])}
                alt={post.title}
                className="w-full max-h-[72vh] object-contain"
              />

              {/* Nút X góc phải trên ảnh */}
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setLightboxOpen(false)}
                className="absolute top-2.5 right-2.5 w-9 h-9 flex items-center justify-center rounded bg-black/50 text-white hover:bg-black/80 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Mũi tên lớn đè hai mép ảnh */}
              {post.images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Ảnh trước"
                    onClick={() => setActiveImageIndex((i) => (i - 1 + post.images.length) % post.images.length)}
                    className="absolute left-0 top-1/2 -translate-y-1/2 h-24 w-12 flex items-center justify-center text-white/85 hover:text-white bg-gradient-to-r from-black/40 to-transparent transition-all"
                  >
                    <ChevronLeft className="w-10 h-10" strokeWidth={2.5} />
                  </button>
                  <button
                    type="button"
                    aria-label="Ảnh sau"
                    onClick={() => setActiveImageIndex((i) => (i + 1) % post.images.length)}
                    className="absolute right-0 top-1/2 -translate-y-1/2 h-24 w-12 flex items-center justify-center text-white/85 hover:text-white bg-gradient-to-l from-black/40 to-transparent transition-all"
                  >
                    <ChevronRight className="w-10 h-10" strokeWidth={2.5} />
                  </button>
                </>
              )}
            </div>

            {/* Thanh caption dưới ảnh */}
            <div className="flex items-center justify-between gap-4 bg-slate-900 px-4 py-2.5 text-xs sm:text-sm">
              <span className="text-slate-300 font-semibold truncate">
                @{post.author?.username || 'traveler'}
              </span>
              <span className="text-slate-400 truncate text-right">
                {post.location}
              </span>
            </div>
          </div>

          {/* Dãy thumbnails */}
          {post.images.length > 1 && (
            <div
              className="mt-4 flex items-center gap-2 overflow-x-auto max-w-full px-4 py-2"
              onClick={(e) => e.stopPropagation()}
            >
              {post.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`flex-shrink-0 w-16 h-11 rounded overflow-hidden border-2 transition-all ${
                    activeImageIndex === idx
                      ? 'border-emerald-500 opacity-100'
                      : 'border-transparent opacity-50 hover:opacity-90'
                  }`}
                >
                  <img
                    src={resolveImageUrl(img)}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>,
        document.body
      )}
    </article>
  );
};

export default PostCard;
