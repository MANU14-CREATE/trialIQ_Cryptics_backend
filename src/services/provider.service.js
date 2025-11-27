import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';
import { ROLE_ORGANIZATION_ADMIN, ROLE_SITE_MANAGER, ROLE_PROVIDER } from '../constants/roles.js';
import { updateUserFromSite, validateUserUniqueness } from './user.service.js';

const prisma = new PrismaClient();

const PROVIDER_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: {
        include: {
          permissions: {
            include: {
              module: true,
            },
          },
        },
      },
    },
  },
  site: true,
  createdBy: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },
};

/**
 * Get all providers
 * @param {string} siteId - Optional site ID filter
 * @param {string} currentUserId - Current logged-in user ID
 * @param {string} currentUserRole - Current user's role name
 */
export const getAllProviders = async (siteId = null, currentUserId = null, currentUserRole = null) => {
  const where = {};
  
  // If user is organization_admin, only show providers from sites under their organization
  if (currentUserRole === ROLE_ORGANIZATION_ADMIN && currentUserId) {
    const userOrganization = await prisma.organization.findUnique({
      where: { user_id: currentUserId },
      include: {
        sites: {
          select: { id: true },
        },
      },
    });
    if (userOrganization && userOrganization.sites.length > 0) {
      const siteIds = userOrganization.sites.map(site => site.id);
      where.site_id = { in: siteIds };
    } else {
      // If organization has no sites, return empty
      return [];
    }
  }
  // If user is site_manager, only show providers from their site
  else if (currentUserRole === ROLE_SITE_MANAGER && currentUserId) {
    const userSite = await prisma.site.findUnique({
      where: { user_id: currentUserId },
    });
    if (userSite) {
      where.site_id = userSite.id;
    } else {
      // If site user doesn't have a site, return empty
      return [];
    }
  }
  // If user is provider, they can only see their own provider record (handled in getById)
  else if (siteId) {
    // If super_admin or app_manager, allow filtering by site_id
    where.site_id = siteId;
  }

  return await prisma.provider.findMany({
    where,
    include: PROVIDER_INCLUDE,
    orderBy: { created_at: 'desc' },
  });
};

/**
 * Get provider by ID
 */
export const getProviderById = async (id) => {
  const provider = await prisma.provider.findUnique({
    where: { id },
    include: PROVIDER_INCLUDE,
  });

  if (!provider) {
    throw new Error('Provider not found');
  }

  return provider;
};

/**
 * Get provider by user ID
 */
export const getProviderByUserId = async (userId) => {
  return await prisma.provider.findUnique({
    where: { user_id: userId },
    include: PROVIDER_INCLUDE,
  });
};

/**
 * Create a new provider
 */
export const createProvider = async (name, email, password, phone, siteId = null, speciality = null, is_active = true, createdBy = null) => {
  return prisma.$transaction(async (tx) => {
    // Check if user with email/phone already exists
    await validateUserUniqueness(tx, { email, phone });

    // If siteId is provided, verify it exists
    if (siteId) {
      const site = await tx.site.findUnique({
        where: { id: siteId },
      });

      if (!site) {
        throw new Error('Site not found');
      }
    }

    // Get provider role
    const providerRole = await tx.role.findFirst({
      where: {
        name: ROLE_PROVIDER,
        entity_type: AppEntityType.provider,
        entity_id: null,
      },
    });

    if (!providerRole) {
      throw new Error('Provider role not found');
    }

    // Hash password
    const hashedPassword = await argon2.hash(password);

    // Create user with provider role
    const user = await tx.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone,
        role_id: providerRole.id,
        created_by: createdBy,
      },
    });

    // Create provider
    const provider = await tx.provider.create({
      data: {
        user_id: user.id,
        site_id: siteId,
        speciality,
        is_active,
        created_by: createdBy,
      },
      include: PROVIDER_INCLUDE,
    });

    return provider;
  });
};

/**
 * Update provider
 */
export const updateProvider = async (id, data) => {
  return prisma.$transaction(async (tx) => {
    // Check if provider exists
    const provider = await tx.provider.findUnique({ where: { id } });
    if (!provider) {
      throw new Error('Provider not found');
    }

    // If siteId is being updated, verify it exists
    if (data.site_id) {
      const site = await tx.site.findUnique({
        where: { id: data.site_id },
      });

      if (!site) {
        throw new Error('Site not found');
      }
    }

    // Update user details if provided
    await updateUserFromSite(tx, provider.user_id, data);

    // Update provider (remove email and phone from data as they're handled above)
    const { name, email, phone, ...providerData } = data;
    const updatedProvider = await tx.provider.update({
      where: { id },
      data: {
        ...providerData,
        updated_at: new Date(),
      },
      include: PROVIDER_INCLUDE,
    });

    return updatedProvider;
  });
};

/**
 * Delete provider
 */
export const deleteProvider = async (id) => {
  return prisma.$transaction(async (tx) => {
    // Check if provider exists
    const provider = await tx.provider.findUnique({ where: { id } });
    if (!provider) {
      throw new Error('Provider not found');
    }

    // First delete the provider
    await tx.provider.delete({
      where: { id },
    });

    // Then delete the associated user
    if (provider.user_id) {
      await tx.user.delete({
        where: { id: provider.user_id },
      });
    }
  });
};
