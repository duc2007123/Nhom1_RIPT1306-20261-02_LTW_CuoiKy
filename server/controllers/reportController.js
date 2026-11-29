import mongoose from 'mongoose';
import Report from '../models/Report.js';
import Post from '../models/Post.js';

export const createReport = async (req, res, next) => {
  try {
    const reporterId = req.user._id || req.user.id;
    const { postId, reason, description } = req.body;

    if (!postId || !mongoose.Types.ObjectId.isValid(postId)) {
      res.status(400);
      throw new Error('ID bài viết không hợp lệ');
    }

    const post = await Post.findById(postId);
    if (!post) {
      res.status(404);
      throw new Error('Bài viết không tồn tại');
    }

    const existingReport = await Report.findOne({
      reporter: reporterId,
      post: postId,
    });

    if (existingReport) {
      res.status(409);
      throw new Error('Bạn đã báo cáo bài viết này trước đó');
    }

    const report = await Report.create({
      reporter: reporterId,
      post: postId,
      reason: reason || 'other',
      description: description || '',
    });

    const populatedReport = await report.populate([
      { path: 'reporter', select: 'name username email' },
      { path: 'post', select: 'title author location' },
    ]);

    res.status(201).json({
      success: true,
      data: populatedReport,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyReports = async (req, res, next) => {
  try {
    const reporterId = req.user._id || req.user.id;
    const reports = await Report.find({ reporter: reporterId })
      .sort({ createdAt: -1 })
      .populate('post', 'title location');

    res.status(200).json({
      success: true,
      data: reports,
    });
  } catch (error) {
    next(error);
  }
};