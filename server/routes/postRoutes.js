import express from 'express';
import {
  getFeedPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  toggleLikePost,
  suggestLocations
} from '../controllers/postController.js';
import { getPostComments, addPostComment } from '../controllers/commentController.js';
import { protect, optionalAuth } from '../middleware/authMiddleware.js';
import { uploadPostImages, cloudifyUploads } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Feed posts (public & followers logic) and Create post
router.route('/')
  .get(optionalAuth, getFeedPosts)
  .post(protect, uploadPostImages.array('images', 6), cloudifyUploads, createPost);

// Location suggestions for the search bar (đặt trước /:id để không bị nuốt)
router.get('/locations/suggest', suggestLocations);

// Single post operations
router.route('/:id')
  .get(optionalAuth, getPostById)
  .put(protect, uploadPostImages.array('images', 6), cloudifyUploads, updatePost)
  .delete(protect, deletePost);

// Like/Unlike post with anti-duplicate
router.post('/:id/like', protect, toggleLikePost);

  // Comments & 1-level replies for post
router.route('/:id/comments')
  .get(optionalAuth, getPostComments)
  .post(protect, addPostComment);

export default router;
