import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Send, CornerDownRight, Reply, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { resolveImageUrl } from '../../utils/imageUrl';

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';
const MAX_LENGTH = 1000;

/**
 * Thành viên 2: Giao diện bình luận + trả lời 1 cấp, có sửa / xóa bình luận.
 * Props:
 *  - postId: id bài viết
 *  - postAuthorId: id chủ bài viết (chủ bài được xóa mọi bình luận trong bài)
 *  - onCommentAdded(): gọi khi thêm bình luận / trả lời
 *  - onCommentDeleted(count): gọi khi xóa, count = số bình luận bị xóa (gồm cả trả lời)
 */
export const CommentSection = ({ postId, postAuthorId, onCommentAdded, onCommentDeleted }) => {
  const { user, token, isAuthenticated } = useAuth();

  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Ô nhập bình luận gốc
  const [newCommentText, setNewCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Bình luận gốc đang được trả lời (mọi trả lời đều gắn về bình luận gốc -> chỉ 1 cấp)
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState('');

  // Bình luận đang được sửa
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');

  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  // Tải bình luận (có hủy request khi đổi bài / unmount)
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    axios
      .get(`/api/posts/${postId}/comments`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: controller.signal
      })
      .then((res) => setComments(res.data.data || []))
      .catch((err) => {
        if (!axios.isCancel(err)) setError(err.response?.data?.message || 'Không thể tải bình luận');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [postId, token]);

  const isOwner = (comment) => user && comment.author?._id && String(comment.author._id) === String(user._id);
  const canDelete = (comment) =>
    user && (isOwner(comment) || String(postAuthorId) === String(user._id) || user.role === 'admin');

  const checkText = (text) => {
    if (!text.trim()) return false;
    if (text.trim().length > MAX_LENGTH) {
      alert(`Bình luận không được quá ${MAX_LENGTH} ký tự`);
      return false; 
    }
    return true;
  };

  // Gửi bình luận gốc (parentId: null)
  const handleTopLevelSubmit = async (e) => {
    e.preventDefault();
    if (!checkText(newCommentText)) return;
    if (!isAuthenticated) {
      alert('Vui lòng đăng nhập để bình luận');
      return;
    }

    try {
      setSubmitting(true);
      const res = await axios.post(
        `/api/posts/${postId}/comments`,
        { content: newCommentText.trim(), parentId: null },
        authHeaders
      );
      setComments((prev) => [{ ...res.data.data, replies: [] }, ...prev]);
      setNewCommentText('');
      if (onCommentAdded) onCommentAdded();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi khi gửi bình luận');
    } finally {
      setSubmitting(false);
    }
  };

  // Gửi trả lời 1 cấp (parentId: id bình luận gốc)
  const handleReplySubmit = async (parentId) => {
    if (!checkText(replyText)) return;

    try {
      setSubmitting(true);
      const res = await axios.post(
        `/api/posts/${postId}/comments`,
        { content: replyText.trim(), parentId },
        authHeaders
      );
      const newReply = res.data.data;
      setComments((prev) =>
        prev.map((c) => (c._id === parentId ? { ...c, replies: [...(c.replies || []), newReply] } : c))
      );
      setReplyingToId(null);
      setReplyText('');
      if (onCommentAdded) onCommentAdded();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi khi gửi phản hồi');
    } finally {
      setSubmitting(false);
    }
  };

  // Mở ô trả lời; khi trả lời một câu trả lời thì gắn @tên và gửi về bình luận gốc
  const openReply = (rootId, mentionName) => {
    if (replyingToId === rootId && !mentionName) {
      setReplyingToId(null);
      return;
    }
    setReplyingToId(rootId);
    setReplyText(mentionName ? `@${mentionName} ` : '');
  };

  const startEdit = (comment) => {
    setEditingId(comment._id);
    setEditText(comment.content);
  };

  const handleEditSubmit = async (commentId) => {
    if (!checkText(editText)) return;
    try {
      setSubmitting(true);
      const res = await axios.put(`/api/comments/${commentId}`, { content: editText.trim() }, authHeaders);
      const updatedContent = res.data.data?.content ?? editText.trim();
      const updatedAt = res.data.data?.updatedAt;
      const patch = (c) => (c._id === commentId ? { ...c, content: updatedContent, updatedAt: updatedAt || c.updatedAt } : c);
      setComments((prev) => prev.map((c) => ({ ...patch(c), replies: (c.replies || []).map(patch) })));
      setEditingId(null);
      setEditText('');
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi khi sửa bình luận');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (comment, isReply) => {
    const hasReplies = !isReply && comment.replies?.length > 0;
    const confirmMsg = hasReplies ? 'Xóa bình luận này và tất cả câu trả lời?' : 'Bạn có chắc muốn xóa bình luận này?';
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await axios.delete(`/api/comments/${comment._id}`, authHeaders);
      setComments((prev) =>
        prev
          .filter((c) => c._id !== comment._id)
          .map((c) => ({ ...c, replies: (c.replies || []).filter((r) => r._id !== comment._id) }))
      );
      if (onCommentDeleted) onCommentDeleted(res.data.deletedCount || 1);
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi khi xóa bình luận');
    }
  };

  const isEdited = (c) => c.updatedAt && c.createdAt && new Date(c.updatedAt) - new Date(c.createdAt) > 1000;

  // Nội dung + các nút thao tác của 1 bình luận (dùng chung cho bình luận gốc và trả lời)
  const renderBody = (comment, rootId, isReply) => (
    <>
      <div className="flex items-center justify-between gap-2">
        {comment.author?._id ? (
          <Link to={`/profile/${comment.author._id}`} className="text-xs font-bold text-slate-900 hover:text-emerald-700">
            {comment.author?.name || 'Thành viên'}
          </Link>
        ) : (
          <span className="text-xs font-bold text-slate-900">{comment.author?.name || 'Thành viên'}</span>
        )}
        <span className="text-[10px] text-slate-400">
          {new Date(comment.createdAt).toLocaleDateString('vi-VN')}
          {isEdited(comment) && ' · đã chỉnh sửa'}
        </span>
      </div>

      {editingId === comment._id ? (
        <div className="mt-1.5 space-y-1.5">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            rows={2}
            autoFocus
            className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-hidden resize-none"
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setEditingId(null)}
              className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
            >
              Hủy
            </button>
            <button
              onClick={() => handleEditSubmit(comment._id)}
              disabled={submitting || !editText.trim()}
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] rounded-lg disabled:opacity-40"
            >
              Lưu
            </button>
          </div>
        </div>
      ) : (
        <p className={`text-xs text-slate-700 mt-1 ${isReply ? '' : 'leading-relaxed'} whitespace-pre-wrap break-words`}>
          {comment.content}
        </p>
      )}

      {editingId !== comment._id && isAuthenticated && (
        <div className="mt-1.5 flex items-center gap-3">
          <button
            onClick={() => openReply(rootId, isReply ? comment.author?.name : null)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-600 transition-colors"
          >
            <Reply className="w-3 h-3" />
            {!isReply && replyingToId === comment._id ? 'Đóng' : 'Trả lời'}
          </button>
          {isOwner(comment) && (
            <button
              onClick={() => startEdit(comment)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-sky-600 transition-colors"
            >
              <Pencil className="w-3 h-3" />
              Sửa
            </button>
          )}
          {canDelete(comment) && (
            <button
              onClick={() => handleDelete(comment, isReply)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              Xóa
            </button>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="border-t border-slate-100 bg-slate-50/70 p-4 sm:p-5 space-y-4">
      {/* Ô nhập bình luận mới */}
      {isAuthenticated ? (
        <form onSubmit={handleTopLevelSubmit} className="flex gap-2">
          <img
            src={resolveImageUrl(user?.avatar) || DEFAULT_AVATAR}
            alt={user?.name}
            className="w-8 h-8 rounded-full object-cover flex-shrink-0"
          />
          <div className="flex-1 relative">
            <input
              type="text"
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              maxLength={MAX_LENGTH}
              placeholder="Chia sẻ cảm nghĩ về chuyến đi này..."
              className="w-full pl-3 pr-10 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden transition-all"
            />
            <button
              type="submit"
              disabled={submitting || !newCommentText.trim()}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-emerald-600 hover:text-emerald-700 disabled:opacity-40 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      ) : (
        <p className="text-xs text-center text-slate-500 py-2">
          Vui lòng <Link to="/login" className="text-emerald-600 font-semibold underline">đăng nhập</Link> để tham gia bình luận.
        </p>
      )}

      {/* Danh sách bình luận */}
      {loading ? (
        <div className="text-center py-4 text-xs text-slate-400">Đang tải bình luận...</div>
      ) : error ? (
        <div className="text-center py-3 text-xs text-rose-500">{error}</div>
      ) : comments.length === 0 ? (
        <div className="text-center py-3 text-xs text-slate-400 flex items-center justify-center gap-1.5">
          <MessageSquare className="w-4 h-4" />
          Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nghĩ!
        </div>
      ) : (
        <div className="space-y-3.5">
          {comments.map((comment) => (
            <div key={comment._id} className="space-y-2">
              {/* Cấp 0: Bình luận gốc */}
              <div className="flex gap-2.5 items-start">
                <img
                  src={resolveImageUrl(comment.author?.avatar) || DEFAULT_AVATAR}
                  alt={comment.author?.name}
                  className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                />
                <div className="flex-1 bg-white p-3 rounded-2xl rounded-tl-xs border border-slate-200/80 shadow-2xs">
                  {renderBody(comment, comment._id, false)}
                </div>
              </div>

              {/* Cấp 1: Các câu trả lời */}
              {comment.replies && comment.replies.length > 0 && (
                <div className="ml-9 space-y-2 border-l-2 border-emerald-100 pl-3">
                  {comment.replies.map((reply) => (
                    <div key={reply._id} className="flex gap-2 items-start">
                      <img
                        src={resolveImageUrl(reply.author?.avatar) || DEFAULT_AVATAR}
                        alt={reply.author?.name}
                        className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                      />
                      <div className="flex-1 bg-white p-2.5 rounded-2xl rounded-tl-xs border border-slate-200/80 shadow-2xs">
                        {renderBody(reply, comment._id, true)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Ô trả lời cho bình luận gốc này */}
              {replyingToId === comment._id && (
                <div className="ml-9 flex gap-2 items-center">
                  <CornerDownRight className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleReplySubmit(comment._id);
                      if (e.key === 'Escape') setReplyingToId(null);
                    }}
                    maxLength={MAX_LENGTH}
                    placeholder={`Phản hồi ${comment.author?.name}...`}
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-hidden"
                    autoFocus
                  />
                  <button
                    onClick={() => handleReplySubmit(comment._id)}
                    disabled={submitting || !replyText.trim()}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl disabled:opacity-40"
                  >
                    Gửi
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CommentSection;
