import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  requireAdmin,
  getReportsForAdmin,
  updateReportStatus,
  deleteViolatingPost,
  getUsersForAdmin,
  getDestinationStats,
} from '../controllers/adminController.js';

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/reports', getReportsForAdmin);
router.patch('/reports/:id', updateReportStatus);
router.delete('/posts/:postId', deleteViolatingPost);
router.get('/users', getUsersForAdmin);
router.get('/stats/destinations', getDestinationStats);

export default router;