import mongoose from 'mongoose';
import Comment from '../models/Comment.js';
import Post from '../models/Post.js';
import User from '../models/User.js';
import { notifyUser } from '../socket/socketHandler.js';

// Thành viên 2: CRUD bình luận + trả lời 1 cấp (parentId)

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';
const MAX_LENGTH = 1000;

const isDbConnected = () => mongoose.connection.readyState === 1;

// Kiểm tra người xem có quyền xem bài viết (chặn bài "Chỉ người theo dõi")
const canViewPost = async (post, user) => {
  if (post.visibility !== 'followers') return true;
  if (!user) return false;
  const userId = user._id.toString();
  if (post.author.toString() === userId || user.role === 'admin') return true;
  const author = await User.findById(post.author).select('followers');
  return !!author && author.followers.some((fId) => fId.toString() === userId);
};

// Tìm bài viết và kiểm tra quyền; trả 404 nếu không có quyền để không lộ sự tồn tại của bài
const findViewablePost = async (postId, user) => {
  if (!mongoose.isValidObjectId(postId)) return null;
  const post = await Post.findById(postId).select('author visibility');
  if (!post || !(await canViewPost(post, user))) return null;
  return post;
};

const validateContent = (content) => {
  const text = typeof content === 'string' ? content.trim() : '';
  if (!text) return { error: 'Nội dung bình luận không được để trống' };
  if (text.length > MAX_LENGTH) return { error: `Bình luận không được quá ${MAX_LENGTH} ký tự` };
  return { text };
};

// @desc    Lấy bình luận của bài viết (bình luận gốc kèm mảng replies)
// @route   GET /api/posts/:id/comments
// @access  Public (Optional Auth)
export const getPostComments = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(200).json({
        success: true,
        count: 1,
        data: [
          {
            _id: '65f000000000000000000301',
            content: 'Chuyến đi đẹp quá bạn ơi! Có thể chia sẻ thêm lịch trình không ạ?',
            createdAt: new Date(),
            author: { name: 'Khánh Linh', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80' },
            replies: [
              {
                _id: '65f000000000000000000302',
                content: 'Cảm ơn bạn nhé! Bạn có thể xem thêm ở bài viết chi tiết nhé.',
                createdAt: new Date(),
                author: { name: 'Hoàng Nam', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80' }
              }
            ]
          }
        ]
      });
    }

    const post = await findViewablePost(req.params.id, req.user);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
    }

    const comments = await Comment.find({ post: post._id })
      .populate('author', 'name username avatar')
      .sort({ createdAt: 1 });

    const topLevelComments = [];
    const repliesMap = {};

    comments.forEach((c) => {
      const obj = c.toObject();
      if (!c.parentId) {
        obj.replies = [];
        topLevelComments.push(obj);
      } else {
        const pId = c.parentId.toString();
        if (!repliesMap[pId]) repliesMap[pId] = [];
        repliesMap[pId].push(obj);
      }
    });

    topLevelComments.forEach((parent) => {
      parent.replies = repliesMap[parent._id.toString()] || [];
    });

    // Bình luận gốc mới nhất lên đầu, các câu trả lời giữ thứ tự cũ -> mới
    topLevelComments.reverse();

    res.status(200).json({ success: true, count: comments.length, data: topLevelComments });
  } catch (error) {
    next(error);
  }
};

// @desc    Thêm bình luận / trả lời bình luận (1 cấp)
// @route   POST /api/posts/:id/comments   body: { content, parentId? }
// @access  Private
export const addPostComment = async (req, res, next) => {
  try {
    const { parentId } = req.body;
    const { text, error } = validateContent(req.body.content);
    if (error) return res.status(400).json({ success: false, message: error });

    if (!isDbConnected()) {
      const mockComment = {
        _id: new mongoose.Types.ObjectId().toString(),
        content: text,
        parentId: parentId || null,
        author: {
          _id: req.user._id,
          name: req.user.name || 'Bạn',
          avatar: req.user.avatar || DEFAULT_AVATAR
        },
        createdAt: new Date()
      };
      return res.status(201).json({ success: true, message: 'Đã gửi bình luận', data: mockComment });
    }

    const post = await findViewablePost(req.params.id, req.user);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
    }

    // Trả lời 1 cấp: nếu trả lời vào một câu trả lời thì gắn về bình luận GỐC
    let rootParentId = null;
    let repliedUserId = null;
    if (parentId) {
      if (!mongoose.isValidObjectId(parentId)) {
        return res.status(400).json({ success: false, message: 'ID bình luận không hợp lệ' });
      }
      const parentComment = await Comment.findById(parentId);
      if (!parentComment || parentComment.post.toString() !== post._id.toString()) {
        return res.status(404).json({ success: false, message: 'Bình luận gốc không tồn tại' });
      }
      rootParentId = parentComment.parentId || parentComment._id;
      repliedUserId = parentComment.author;
    }

    const comment = await Comment.create({
      post: post._id,
      author: req.user._id,
      content: text,
      parentId: rootParentId
    });

    const populatedComment = await Comment.findById(comment._id).populate('author', 'name username avatar');

    // Thông báo thời gian thực cho chủ bài viết và người được trả lời
    const notifyTargets = new Set([post.author.toString()]);
    if (repliedUserId) notifyTargets.add(repliedUserId.toString());
    notifyTargets.delete(req.user._id.toString());
    for (const targetId of notifyTargets) {
      await notifyUser({
        recipient: targetId,
        sender: req.user,
        type: repliedUserId && targetId === repliedUserId.toString() ? 'reply' : 'comment',
        post: post._id,
        comment: comment._id,
        message: repliedUserId && targetId === repliedUserId.toString()
          ? `${req.user.name} đã trả lời bình luận của bạn`
          : `${req.user.name} đã bình luận về bài viết của bạn`
      });
    }

    res.status(201).json({ success: true, message: 'Đã gửi bình luận', data: populatedComment });
  } catch (error) {
    next(error);
  }
};

// @desc    Sửa bình luận (chỉ tác giả)
// @route   PUT /api/comments/:id   body: { content }
// @access  Private
export const updateComment = async (req, res, next) => {
  try {
    const { text, error } = validateContent(req.body.content);
    if (error) return res.status(400).json({ success: false, message: error });

    if (!isDbConnected()) {
      return res.status(200).json({ success: true, message: 'Đã cập nhật bình luận', data: { _id: req.params.id, content: text } });
    }

    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ success: false, message: 'Không tìm thấy bình luận' });

    if (comment.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Bạn chỉ có thể sửa bình luận của mình' });
    }

    comment.content = text;
    await comment.save();

    const populatedComment = await Comment.findById(comment._id).populate('author', 'name username avatar');
    res.status(200).json({ success: true, message: 'Đã cập nhật bình luận', data: populatedComment });
  } catch (error) {
    next(error);
  }
};

// @desc    Xóa bình luận (tác giả bình luận, chủ bài viết hoặc admin). Xóa bình luận gốc sẽ xóa luôn các trả lời.
// @route   DELETE /api/comments/:id
// @access  Private
export const deleteComment = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(200).json({ success: true, message: 'Đã xóa bình luận', deletedCount: 1 });
    }

    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ success: false, message: 'Không tìm thấy bình luận' });

    const post = await Post.findById(comment.post).select('author');
    const userId = req.user._id.toString();
    const canDelete =
      comment.author.toString() === userId ||
      (post && post.author.toString() === userId) ||
      req.user.role === 'admin';

    if (!canDelete) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa bình luận này' });
    }

    const result = await Comment.deleteMany({
      $or: [{ _id: comment._id }, { parentId: comment._id }]
    });

    res.status(200).json({ success: true, message: 'Đã xóa bình luận', deletedCount: result.deletedCount });
  } catch (error) {
    next(error);
  }
};
