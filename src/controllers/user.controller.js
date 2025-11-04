import { getUserById } from '../services/auth.service.js';

/**
 * Get current authenticated user
 */
export const getMe = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    const user = await getUserById(userId);

    res.json({
      success: true,
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};

