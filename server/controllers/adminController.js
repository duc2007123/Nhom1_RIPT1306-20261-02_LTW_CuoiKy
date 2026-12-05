import mongoose from 'mongoose';
import Report from '../models/Report.js';
import Post from '../models/Post.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403);
    return next(new Error('Truy cập bị từ chối: yêu cầu quyền quản trị viên'));
  }
  return next();
};

export const getReportsForAdmin = async (req, res, next) => {
  try {
    const { status } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const skip = (page - 1) * limit;

    const filter = {};
    if (status && ['pending', 'resolved', 'dismissed'].includes(status)) {
      filter.status = status;
    }

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('reporter', 'name username email')
        .populate({
          path: 'post',
          select: 'title content images location author createdAt visibility travelDate cost',
          populate: { path: 'author', select: 'name username email avatar isLocked' },
        })
        .populate('reviewedBy', 'name username'),
      Report.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: reports,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateReportStatus = async (req, res, next) => {
  try {
    const adminId = req.user._id || req.user.id;
    const { id } = req.params;
    const { status } = req.body;

    if (!['pending', 'resolved', 'dismissed'].includes(status)) {
      res.status(400);
      throw new Error('Trạng thái báo cáo không hợp lệ');
    }

    const report = await Report.findByIdAndUpdate(
      id,
      {
        $set: {
          status,
          reviewedBy: adminId,
          reviewedAt: new Date(),
        },
      },
      { new: true }
    ).populate('reporter', 'name username').populate('post', 'title');

    if (!report) {
      res.status(404);
      throw new Error('Không tìm thấy báo cáo');
    }

    res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteViolatingPost = async (req, res, next) => {
  try {
    const adminId = req.user._id || req.user.id;
    const { postId } = req.params;
    const { reportId } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      res.status(400);
      throw new Error('ID bài viết không hợp lệ');
    }

    const post = await Post.findById(postId);
    if (!post) {
      res.status(404);
      throw new Error('Bài viết không tồn tại hoặc đã bị xóa');
    }

    const postTitle = post.title || 'bài viết';
    const authorId = post.author;

    await Post.findByIdAndDelete(postId);

    await Report.updateMany(
      { post: postId, status: 'pending' },
      {
        $set: {
          status: 'resolved',
          reviewedBy: adminId,
          reviewedAt: new Date(),
        },
      }
    );

    if (reportId && mongoose.Types.ObjectId.isValid(reportId)) {
      await Report.findByIdAndUpdate(reportId, {
        $set: {
          status: 'resolved',
          reviewedBy: adminId,
          reviewedAt: new Date(),
        },
      });
    }

    if (authorId) {
      await Notification.create({
        recipient: authorId,
        sender: adminId,
        type: 'post_deleted',
        message: `Bài viết "${postTitle}" đã bị quản trị viên xóa do vi phạm quy định.`,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Đã xóa bài viết vi phạm và cập nhật trạng thái báo cáo',
      deletedPostId: postId,
    });
  } catch (error) {
    next(error);
  }
};

export const getUsersForAdmin = async (req, res, next) => {
  try {
    const users = await User.find({})
      .select('-password')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

export const getDestinationStats = async (req, res, next) => {
  try {
    const topN = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

    const stats = await Post.aggregate([
      {
        $match: {
          location: { $exists: true, $ne: null, $ne: '' },
        },
      },
      {
        $group: {
          _id: { $trim: { input: '$location' } },
          postCount: { $sum: 1 },
          totalLikes: { $sum: { $size: { $ifNull: ['$likes', []] } } },
          avgCost: { $avg: { $ifNull: ['$cost', 0] } },
        },
      },
      {
        $project: {
          _id: 0,
          location: '$_id',
          postCount: 1,
          totalLikes: 1,
          avgCost: { $round: ['$avgCost', 0] },
        },
      },
      {
        $sort: { postCount: -1, totalLikes: -1 },
      },
      {
        $limit: topN,
      },
    ]);

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};