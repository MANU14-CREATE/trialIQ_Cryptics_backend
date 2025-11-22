import { z } from 'zod';
import { registerUser, loginUser, getUserById } from '../services/auth.service.js';
import { generateAccessToken } from '../utils/jwt.js';
import { verifyRefreshToken } from '../utils/jwt.js';

// Validation schemas
const registerSchema = z.object({
  name: z.string().min(1, 'Name is required').optional().nullable(),
  email: z.string().email('Invalid email format').optional().nullable(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional().nullable(),
});

const loginSchema = z.object({
  identifier: z.string().min(1, 'Identifier must not be empty').optional(),
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().min(1, 'Phone must not be empty').optional(),
  password: z.string().min(1, 'Password is required'),
}).refine((data) => {
  // At least one of identifier, email, or phone must be provided
  return data.identifier || data.email || data.phone;
}, {
  message: 'Either identifier, email, or phone must be provided',
  path: ['identifier'],
});

/**
 * Register a new user
 */
export const register = async (req, res, next) => {
  try {
    // Validate input
    const validatedData = registerSchema.parse(req.body);

    // At least email or phone must be provided
    if (!validatedData.email && !validatedData.phone) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Either email or phone must be provided',
        },
      });
    }

    // Get created_by from authenticated user if available
    const createdBy = req.user?.userId || null;

    // Register user
    const user = await registerUser(
      validatedData.name,
      validatedData.email || null,
      validatedData.password,
      validatedData.phone || null,
      createdBy
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Validation error',
          details: error.errors,
        },
      });
    }
    next(error);
  }
};

/**
 * Login user
 */
export const login = async (req, res, next) => {
  try {
    // Validate input
    const validatedData = loginSchema.parse(req.body);

    // Determine identifier: use identifier if provided, otherwise use email or phone
    const identifier = validatedData.identifier || validatedData.email || validatedData.phone;

    // Login user
    const { user, accessToken, refreshToken } = await loginUser(
      identifier,
      validatedData.password
    );

    // Set refresh token as HTTP-only cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user,
        accessToken,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Validation error',
          details: error.errors,
        },
      });
    }
    next(error);
  }
};

/**
 * Refresh access token
 */
export const refresh = async (req, res, next) => {
  try {
    // Get refresh token from cookie
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        error: {
          message: 'Refresh token not provided',
        },
      });
    }

    // Verify refresh token
    const decoded = verifyRefreshToken(refreshToken);

    // Fetch user to get current role
    const user = await getUserById(decoded.userId);

    // Generate new access token
    const accessToken = generateAccessToken({
      userId: user.id,
      email: user.email,
      phone: user.phone,
    });

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Logout user
 */
export const logout = async (req, res, next) => {
  try {
    // Clear refresh token cookie
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });

    res.json({
      success: true,
      message: 'Logout successful',
    });
  } catch (error) {
    next(error);
  }
};
