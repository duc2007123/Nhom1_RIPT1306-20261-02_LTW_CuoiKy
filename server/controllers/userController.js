import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { uploadDir } from '../middleware/uploadMiddleware.js';
import Post from '../models/Post.js';
import { notifyUser } from '../socket/socketHandler.js';

// Pre-seeded users for suggestions when offline
const fallbackSuggestions = [
  {
    _id: '65f000000000000000000003',
    name: 'Khánh Linh',
    username: 'khanhlinh_wander',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
    bio: 'Foodie & Travel Blogger. Tìm kiếm quán cà phê chill và biển xanh cát trắng 🏝️.',
    reason: 'Cùng từng check-in tại Phú Quốc'
  },
  {
    _id: '65f000000000000000000004',
    name: 'Minh Hoàng',
    username: 'hoang_backpacker',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
    bio: 'Nhiếp ảnh gia nghiệp dư. Đam mê săn mây và cắm trại ngoài trời ⛺.',
    reason: 'Có 2 bạn chung'
  }
];

// @desc    Follow a user
// @route   POST /api/users/:id/follow
// @access  Private
export const followUser = async (req, res, next) => {
  try {
    const targetUserId = req.params.id;
    const currentUserId = req.user._id;

    if (targetUserId.toString() === currentUserId.toString()) {
      return res.status(400).json({ success: false, message: 'Bạn không thể tự theo dõi chính mình' });
    }

    let followersCount = 0;
    if (mongoose.connection.readyState === 1) {
      if (!mongoose.isValidObjectId(targetUserId)) {
        return res.status(400).json({ success: false, message: 'ID người dùng không hợp lệ' });
      }
      const targetUser = await User.findById(targetUserId);
      if (!targetUser || targetUser.isLocked) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });

      const alreadyFollowing = targetUser.followers.some((fId) => fId.toString() === currentUserId.toString());

      await User.findByIdAndUpdate(currentUserId, { $addToSet: { following: targetUserId } });
      const updatedTarget = await User.findByIdAndUpdate(
        targetUserId,
        { $addToSet: { followers: currentUserId } },
        { new: true }
      ).select('followers');
      followersCount = updatedTarget?.followers?.length || 0;

      // Chỉ gửi thông báo ở lần theo dõi đầu tiên (tránh spam khi bấm lặp lại)
      if (!alreadyFollowing) {
        await notifyUser({
          recipient: targetUserId,
          sender: req.user,
          type: 'follow',
          message: `${req.user.name} đã bắt đầu theo dõi bạn`
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Đã theo dõi người dùng',
        isFollowing: true,
        followersCount: updatedTarget?.followers?.length || 0
      });
    }

    res.status(200).json({
      success: true,
      message: 'Đã theo dõi người dùng thành công',
      isFollowing: true,
      followersCount
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Unfollow a user
// @route   POST /api/users/:id/unfollow or DELETE /api/users/:id/follow
// @access  Private
export const unfollowUser = async (req, res, next) => {
  try {
    const targetUserId = req.params.id;
    const currentUserId = req.user._id;

    if (targetUserId.toString() === currentUserId.toString()) {
      return res.status(400).json({ success: false, message: 'Bạn không thể tự hủy theo dõi chính mình' });
    }
    let followersCount = 0;
    if (mongoose.connection.readyState === 1) {
      if (!mongoose.isValidObjectId(targetUserId)) {
        return res.status(400).json({ success: false, message: 'ID người dùng không hợp lệ' });
      }
      const targetUser = await User.findById(targetUserId);
      if (!targetUser) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
      await User.findByIdAndUpdate(currentUserId, { $pull: { following: targetUserId } });
      const updatedTarget = await User.findByIdAndUpdate(
        targetUserId,
        { $pull: { followers: currentUserId } },
        { new: true }
      ).select('followers');
      followersCount = updatedTarget?.followers?.length || 0;
    }

    res.status(200).json({
      success: true,
      message: 'Đã hủy theo dõi người dùng thành công',
      isFollowing: false,
      followersCount
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Lock / Unlock User account (toggle or explicit state)
// @route   PUT /api/users/:id/lock, PATCH /api/users/:id/lock
// @access  Private (Admin Only)
export const toggleLockUser = async (req, res, next) => {
  try {
    const targetUserId = req.params.id;
    const currentUserId = req.user?._id;

    if (currentUserId && targetUserId.toString() === currentUserId.toString()) {
      return res.status(400).json({ success: false, message: 'Bạn không thể tự khóa tài khoản của chính mình' });
    }

    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(targetUserId);
      if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
      if (user.role === 'admin') return res.status(400).json({ success: false, message: 'Không thể khóa tài khoản Quản trị viên (Admin)' });

      if (typeof req.body.isLocked === 'boolean') {
        user.isLocked = req.body.isLocked;
      } else {
        user.isLocked = !user.isLocked;
      }
      await user.save();

      return res.status(200).json({
        success: true,
        message: user.isLocked ? 'Đã khóa tài khoản người dùng thành công' : 'Đã mở khóa tài khoản người dùng thành công',
        isLocked: user.isLocked,
        data: {
          _id: user._id,
          name: user.name,
          username: user.username,
          isLocked: user.isLocked
        }
      });
    }

    // Fallback mode for offline testing
    let newLockedState = true;
    if (typeof req.body.isLocked === 'boolean') {
      newLockedState = req.body.isLocked;
    }
    res.status(200).json({
      success: true,
      message: newLockedState ? 'Đã khóa tài khoản người dùng thành công (Dự phòng)' : 'Đã mở khóa tài khoản người dùng thành công (Dự phòng)',
      isLocked: newLockedState
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Explicitly Lock User account
// @route   PUT /api/users/:id/lock
// @access  Private (Admin Only)
export const lockUser = async (req, res, next) => {
  req.body.isLocked = true;
  return toggleLockUser(req, res, next);
};

// @desc    Explicitly Unlock User account
// @route   PUT /api/users/:id/unlock
// @access  Private (Admin Only)
export const unlockUser = async (req, res, next) => {
  req.body.isLocked = false;
  return toggleLockUser(req, res, next);
};

// @desc    Get smart follow suggestions
// @route   GET /api/users/suggestions
// @access  Private
export const getSuggestedUsers = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, count: fallbackSuggestions.length, data: fallbackSuggestions });
    }

    const currentUserId = req.user._id;
    const followingIds = req.user.following || [];

    const myPosts = await Post.find({ author: currentUserId }).select('location');
    const myLocations = Array.from(new Set(myPosts.map((p) => p.location.trim().toLowerCase())));

    const candidateUsers = await User.find({
      _id: { $nin: [...followingIds, currentUserId] },
      isLocked: false
    }).select('name username avatar bio followers following').limit(20);

    const scoredUsers = await Promise.all(
      candidateUsers.map(async (candidate) => {
        const candidatePosts = await Post.find({ author: candidate._id }).select('location');
        const candidateLocations = candidatePosts.map((p) => p.location.trim().toLowerCase());

        let commonCount = 0;
        let matchedLocationName = '';
        for (const loc of candidateLocations) {
          if (myLocations.includes(loc)) {
            commonCount++;
            matchedLocationName = loc;
          }
        }

        const mutualFollowersCount = candidate.followers.filter((fId) =>
          followingIds.some((myFollowId) => myFollowId.toString() === fId.toString())
        ).length;

        let reason = 'Người dùng năng nổ';
        if (commonCount > 0) reason = `Cùng từng check-in tại ${matchedLocationName}`;
        else if (mutualFollowersCount > 0) reason = `Có ${mutualFollowersCount} bạn chung`;

        return {
          _id: candidate._id,
          name: candidate.name,
          username: candidate.username,
          avatar: candidate.avatar,
          bio: candidate.bio,
          postsCount: candidatePosts.length,
          followersCount: candidate.followers.length,
          reason,
          score: commonCount * 3 + mutualFollowersCount * 2 + candidate.followers.length
        };
      })
    );

    scoredUsers.sort((a, b) => b.score - a.score);
    res.status(200).json({ success: true, count: scoredUsers.length, data: scoredUsers.slice(0, 6) });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user profile
// @route   GET /api/users/:id/profile
// @access  Public (Optional Auth)
export const getUserProfile = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({
        success: true,
        data: {
          _id: req.params.id,
          name: 'Hoàng Nam',
          username: 'hoangnam_traveler',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
          bio: 'Kẻ mê xê dịch, thích ngắm bình minh trên các cung đèo Tây Bắc 🌄.',
          postsCount: 3,
          followersCount: 15,
          followingCount: 8,
          isFollowing: false
        }
      });
    }

    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });

    const postsCount = await Post.countDocuments({ author: user._id });
    const isFollowing = req.user
      ? user.followers.some((fId) => fId.toString() === req.user._id.toString())
      : false;

    res.status(200).json({
      success: true,
      data: {
        ...user.toObject(),
        postsCount,
        followersCount: user.followers.length,
        followingCount: user.following.length,
        isFollowing
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Danh sách người theo dõi / đang theo dõi của một user
// @route   GET /api/users/:id/followers  |  GET /api/users/:id/following
// @access  Public (Optional Auth)
export const getFollowList = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, type: req.query.type === 'following' ? 'following' : 'followers', data: [] });
    }

    const type = req.query.type === 'following' ? 'following' : 'followers';
    const user = await User.findById(req.params.id)
      .select(type)
      .populate(type, 'name username avatar');

    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });

    // isFollowing: người xem hiện đang follow từng user trong danh sách không
    let viewerFollowing = [];
    if (req.user) {
      const viewer = await User.findById(req.user._id).select('following');
      viewerFollowing = (viewer?.following || []).map((id) => id.toString());
    }

    const data = (user[type] || []).map((u) => ({
      _id: u._id,
      name: u.name,
      username: u.username,
      avatar: u.avatar,
      isFollowing: viewerFollowing.includes(u._id.toString())
    }));

    res.status(200).json({ success: true, type, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Cập nhật thông tin cá nhân (họ tên, giới thiệu, ảnh đại diện)
// @route   PUT /api/users/profile   (multipart/form-data: name, bio, avatar[file])
// @access  Private
export const updateProfile = async (req, res, next) => {
  try {
    const errors = [];
    const updates = {};

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) errors.push('Họ và tên không được để trống');
      else if (name.length > 50) errors.push('Họ và tên tối đa 50 ký tự');
      else updates.name = name;
    }

    if (req.body.bio !== undefined) {
      const bio = String(req.body.bio).trim();
      if (bio.length > 200) errors.push('Phần giới thiệu tối đa 200 ký tự');
      else updates.bio = bio;
    }

    if (errors.length > 0) {
      if (req.file) fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ success: false, message: errors.join(', ') });
    }

    if (req.file) updates.avatar = `/uploads/${req.file.filename}`;

    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({
        success: true,
        message: 'Đã cập nhật trang cá nhân (Chế độ offline dự phòng)',
        data: { ...(req.user.toObject ? req.user.toObject() : req.user), ...updates }
      });
    }

    const oldAvatar = req.user.avatar;
    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true
    }).select('-password');

    // Xóa file ảnh đại diện cũ nếu là ảnh đã upload lên server
    if (updates.avatar && oldAvatar && oldAvatar.startsWith('/uploads/')) {
      fs.promises.unlink(path.join(uploadDir, path.basename(oldAvatar))).catch(() => {});
    }

    res.status(200).json({ success: true, message: 'Đã cập nhật trang cá nhân', data: user });
  } catch (error) {
    next(error);
  }
};

// @desc    Tìm người dùng theo tên / username (dùng với useDebounce ở client)
// @route   GET /api/users/search?q=
// @access  Public
export const searchUsers = async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 50);
    if (!q) return res.status(200).json({ success: true, count: 0, data: [] });

    if (mongoose.connection.readyState !== 1) {
      const keyword = q.toLowerCase();
      const data = fallbackSuggestions.filter(
        (u) => u.name.toLowerCase().includes(keyword) || u.username.includes(keyword)
      );
      return res.status(200).json({ success: true, count: data.length, data });
    }

    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const users = await User.find({
      isLocked: false,
      $or: [{ name: regex }, { username: regex }]
    })
      .select('name username avatar bio')
      .limit(10);

    res.status(200).json({ success: true, count: users.length, data: users });
  } catch (error) {
    next(error);
  }
};
