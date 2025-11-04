import express from 'express';
import { getMe } from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

// All user routes require authentication
router.use(authenticate);

router.get('/me', getMe);

export default router;

