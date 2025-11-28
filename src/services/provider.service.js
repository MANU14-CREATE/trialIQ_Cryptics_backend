import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';
import { ROLE_ORGANIZATION_ADMIN, ROLE_SITE_MANAGER, ROLE_PROVIDER, SYSTEM_ROLES } from '../constants/roles.js';
import { getCurrentUserRole, updateUserFromSite, validateUserUniqueness } from './user.service.js';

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
 * @param {string[]} accessibleSiteIds - Array of site IDs the user is allowed to see providers for. If null, no site-based restrictions are applied (for super admins).
 */
export const getAllProviders = async (siteId = null, user) => {
  let accessibleSiteIds = null; // null means no restrictions (for super_admin/app_manager)
  const userRole = await getCurrentUserRole(user.userId);

  if (!SYSTEM_ROLES.includes(userRole.name)) {
    if (userRole.name === ROLE_ORGANIZATION_ADMIN) {
      const org = await prisma.organization.findUnique({
        where: { user_id: user.id },
        include: { sites: { select: { id: true } } },
      });
      accessibleSiteIds = org?.sites.map((s) => s.id) || [];
    } else if (userRole.name === ROLE_SITE_MANAGER) {
      const site = await prisma.site.findUnique({ where: { user_id: user.id } });
      accessibleSiteIds = site ? [site.id] : [];
    } else if (userRole.entity_type === AppEntityType.organization && userRole.entity_id) {
      const org = await prisma.organization.findUnique({
        where: { id: userRole.entity_id },
        include: { sites: { select: { id: true } } },
      });
      accessibleSiteIds = org?.sites.map((s) => s.id) || [];
    } else if (userRole.entity_type === AppEntityType.site && userRole.entity_id) {
      accessibleSiteIds = [userRole.entity_id];
    } else {
      // For other roles like provider, they can't list providers unless they are associated with a site
      // and that logic is handled by accessibleSiteIds being an empty array if no sites are found.
      accessibleSiteIds = [];
    }
  }

  // If a specific siteId is requested, and the user is not a super_admin/app_manager,
  // ensure it's in their list of accessible sites.
  if (siteId && accessibleSiteIds !== null && !accessibleSiteIds.includes(siteId)) {
    throw new Error('Forbidden: insufficient permissions');
  }

  const where = {};

  if (siteId) {
    where.site_id = siteId;
  }

  if (accessibleSiteIds !== null) {
    // If a filter is already on site_id, we should respect that, but only if it's within the accessible sites.
    if (where.site_id && !accessibleSiteIds.includes(where.site_id)) {
      return []; // The requested site_id is not accessible.
    }

    // If no specific site_id is requested, filter by all accessible sites.
    if (!where.site_id) {
      where.site_id = { in: accessibleSiteIds };
    }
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
export const createProvider = async (data, currentUser) => {
  return prisma.$transaction(async (tx) => {
    const createdBy = currentUser.userId;
    const { name, email, password, phone, site_id = null, speciality = null, is_active = true } = data;

    // Check if user with email/phone already exists
    await validateUserUniqueness(tx, { email, phone });

    // If siteId is provided, verify it exists
    if (site_id) {
      const site = await tx.site.findUnique({ where: { id: site_id } });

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
        site_id,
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

    // Update provider (remove email, phone and password from data as they're handled above)
    const { name, email, phone, password, ...providerData } = data;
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
