import { Router } from 'express';
import { verifySupabaseJwt } from '../middleware/authMiddleware.js';

const router = Router();

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile and role.
 */
router.get('/me', verifySupabaseJwt, (req, res) => {
  res.json({ user: req.user });
});

export default router;
