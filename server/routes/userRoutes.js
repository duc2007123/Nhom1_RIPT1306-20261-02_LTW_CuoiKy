import express from 'express';
import {
  followUser,
  unfollowUser,
  toggleLockUser,
  getSuggestedUsers,
  getUserProfile,
  updateProfile,
  searchUsers
} from '../controllers/userController.js';
import { protect, optionalAuth, adminOnly } from '../middleware/authMiddleware.js';
import { uploadAvatar } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Suggestions algorithm (Topic 5 advanced recommendation)
router.get('/suggestions', protect, getSuggestedUsers);

// Tìm người dùng theo tên / username
router.get('/search', searchUsers);

// Cập nhật trang cá nhân của chính mình (họ tên, giới thiệu, ảnh đại diện)
router.put('/profile', protect, uploadAvatar, updateProfile);

// User profile
router.get('/:id/profile', optionalAuth, getUserProfile);

// Follow / Unfollow APIs
router.post('/:id/follow', protect, followUser);
router.delete('/:id/follow', protect, unfollowUser);
router.post('/:id/unfollow', protect, unfollowUser);

// Admin lock / unlock user account
router.put('/:id/lock', protect, adminOnly, toggleLockUser);

export default router;
