import express from 'express';
import { login, refresh, logout } from '../controllers/auth.controller.js';
import { authLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Apply rate limiting to auth routes
router.use(authLimiter);

router.post('/login', login);
router.post('/refresh', refresh);
router.post('/logout', logout);

export default router;

