import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import { generateAccessToken, generateRefreshToken } from '../utils/jwt.js';

const prisma = new PrismaClient();

const USER_ROLE_INCLUDE = {
  role: {
    include: {
      permissions: {
        include: {
          module: true,
        },
      },
    },
  },
};

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role_id: true,
  created_at: true,
  updated_at: true,
  ...USER_ROLE_INCLUDE,
};

const USER_INCLUDE = {
  ...USER_ROLE_INCLUDE,
  organization: true,
  sponsor: true,
  site: true,
  provider: true,
};

/**
 * Register a new user
 */
export const registerUser = async (name, email, password, phone = null, createdBy = null) => {
  return prisma.$transaction(async (tx) => {
    // Check if user already exists (by email if provided)
    if (email) {
      const existingUser = await tx.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        throw new Error('User with this email already exists');
      }
    }

    // Check if user exists by phone if provided
    if (phone) {
      const existingUserByPhone = await tx.user.findFirst({
        where: { phone },
      });

      if (existingUserByPhone) {
        throw new Error('User with this phone already exists');
      }
    }

    // Hash password with Argon2
    const hashedPassword = await argon2.hash(password);

    // Create user
    const user = await tx.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone,
        created_by: createdBy,
      },
      select: USER_SELECT,
    });

    return user;
  });
};

/**
 * Login user by email or phone and generate tokens
 */
export const loginUser = async (identifier, password) => {
  // Find user by email or phone
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: identifier },
        { phone: identifier },
      ],
    },
    include: USER_INCLUDE,
  });

  if (!user) {
    throw new Error('Invalid email/phone or password');
  }

  // Verify password
  const isPasswordValid = await argon2.verify(user.password, password);

  if (!isPasswordValid) {
    throw new Error('Invalid email/phone or password');
  }

  // Check if user's related entity is active
  // For site users
  if (user.site && !user.site.is_active) {
    throw new Error('Site is inactive. Login not allowed');
  }

  // For sponsor users
  if (user.sponsor && !user.sponsor.is_active) {
    throw new Error('Sponsor is inactive. Login not allowed');
  }

  // For provider users
  if (user.provider && !user.provider.is_active) {
    throw new Error('Provider is inactive. Login not allowed');
  }

  // For organization users
  if (user.organization && !user.organization.is_active) {
    throw new Error('Organization is inactive. Login not allowed');
  }

  // Check if user's role was created by an inactive site/sponsor/provider/organization
  if (user.role && user.role.entity_id) {
    const roleCreator = await prisma.user.findUnique({
      where: { id: user.role.entity_id },
      include: {
        site: true,
        sponsor: true,
        provider: true,
        organization: true,
      },
    });

    if (roleCreator) {
      // If role creator is a site user and site is inactive
      if (roleCreator.site && !roleCreator.site.is_active) {
        throw new Error('Your organization (Site) is inactive. Login not allowed');
      }

      // If role creator is a sponsor user and sponsor is inactive
      if (roleCreator.sponsor && !roleCreator.sponsor.is_active) {
        throw new Error('Your organization (Sponsor) is inactive. Login not allowed');
      }

      // If role creator is a provider user and provider is inactive
      if (roleCreator.provider && !roleCreator.provider.is_active) {
        throw new Error('Your organization (Provider) is inactive. Login not allowed');
      }

      // If role creator is an organization user and organization is inactive
      if (roleCreator.organization && !roleCreator.organization.is_active) {
        throw new Error('Your organization is inactive. Login not allowed');
      }
    }
  }

  // Generate tokens
  const accessToken = generateAccessToken({
    userId: user.id,
    email: user.email,
    phone: user.phone,
  });

  const refreshToken = generateRefreshToken({
    userId: user.id,
    email: user.email,
    phone: user.phone,
  });

  // Return user data and tokens
  const { password: _, ...userWithoutPassword } = user;
  return {
    user: userWithoutPassword,
    accessToken,
    refreshToken,
  };
};

/**
 * Get user by ID
 */
export const getUserById = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { ...USER_SELECT, ...USER_INCLUDE },
  });

  if (!user) {
    throw new Error('User not found');
  }

  return user;
};

/**
 * Get all users
 */
export const getAllUsers = async () => {
  return await prisma.user.findMany({
    select: { ...USER_SELECT, ...USER_INCLUDE },
    orderBy: { created_at: 'desc' },
  });
};

/**
 * Update user
 */
export const updateUser = async (userId, data) => {
  return prisma.$transaction(async (tx) => {
    // Check if user exists
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error('User not found');
    }

    // If email is being updated, check for duplicates
    if (data.email) {
      const existingUser = await tx.user.findUnique({
        where: { email: data.email },
      });

      if (existingUser && existingUser.id !== userId) {
        throw new Error('User with this email already exists');
      }
    }

    // If phone is being updated, check for duplicates
    if (data.phone) {
      const existingUser = await tx.user.findFirst({
        where: { phone: data.phone },
      });

      if (existingUser && existingUser.id !== userId) {
        throw new Error('User with this phone already exists');
      }
    }

    // Update user
    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: {
        ...data,
        updated_at: new Date(),
      },
      select: USER_SELECT,
    });

    return updatedUser;
  });
};

/**
 * Assign role to user
 */
export const assignRoleToUser = async (userId, roleId) => {
  return prisma.$transaction(async (tx) => {
    // Check if user exists
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error('User not found');
    }

    // Check if role exists
    const role = await tx.role.findUnique({
      where: { id: roleId },
    });

    if (!role) {
      throw new Error('Role not found');
    }

    // Update user role
    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: {
        role_id: roleId,
        updated_at: new Date(),
      },
      select: USER_SELECT,
    });

    return updatedUser;
  });
};

/**
 * Delete user
 */
export const deleteUser = async (userId) => {
  return prisma.$transaction(async (tx) => {
    // Check if user exists
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error('User not found');
    }

    await tx.user.delete({
      where: { id: userId },
    });
  });
};