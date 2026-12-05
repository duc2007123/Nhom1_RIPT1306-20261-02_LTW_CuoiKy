import express from 'express';
import { getTopLocations } from '../controllers/statsController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// optionalAuth để thống kê tính theo quyền xem của từng user (khách chỉ thấy bài public)
router.get('/top-locations', optionalAuth, getTopLocations);

export default router;
