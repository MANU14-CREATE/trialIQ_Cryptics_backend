import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';
import { validateUserUniqueness, updateUserFromSite, getCurrentUserRole } from './user.service.js';
import { ROLE_SITE_MANAGER, SYSTEM_ROLES, ROLE_ORGANIZATION_ADMIN } from '../constants/roles.js';

const prisma = new PrismaClient();

const SITE_INCLUDE = {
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
  organization: true,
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
 * Get all sites
 * @param {string} organizationId - Optional organization ID filter
 */
export const getAllSites = async (user, organizationId = null) => {
  const where = {};
  const userRole = await getCurrentUserRole(user.userId);

  if (SYSTEM_ROLES.includes(userRole.name)) {
    // System roles can see all sites, optionally filtered by organizationId
    if (organizationId) {
      where.organization_id = organizationId;
    }
  } else {
    let accessibleOrgId = null;
    if (userRole.name === ROLE_ORGANIZATION_ADMIN) {
      const org = await prisma.organization.findUnique({ where: { user_id: user.userId } });
      accessibleOrgId = org?.id;
    } else if (userRole.entity_type === AppEntityType.organization && userRole.entity_id) {
      accessibleOrgId = userRole.entity_id;
    }

    if (!accessibleOrgId) {
      // If user is not a system admin and not associated with an organization, they can't see any sites.
      return [];
    }

    // If they request a specific org, it must be their own.
    if (organizationId && organizationId !== accessibleOrgId) {
      return [];
    }
    where.organization_id = accessibleOrgId;
  }

  return await prisma.site.findMany({
    where,
    include: SITE_INCLUDE,
    orderBy: { created_at: 'desc' },
  });
};

/**
 * Get site by ID
 */
export const getSiteById = async (id) => {
  const site = await prisma.site.findUnique({
    where: { id },
    include: SITE_INCLUDE,
  });

  if (!site) {
    throw new Error('Site not found');
  }

  return site;
};

/**
 * Get site by user ID
 */
export const getSiteByUserId = async (userId) => {
  return await prisma.site.findUnique({
    where: { user_id: userId },
    include: SITE_INCLUDE,
  });
};

/**
 * Create a new site
 */
export const createSite = async (data, currentUser) => {
  return prisma.$transaction(async (tx) => {
    const {
      name,
      email,
      password,
      phone,
      address,
      contact_person_name,
      contact_person_phone,
      contact_person_email,
      contact_person_location,
      is_active,
    } = data;
    let { organization_id } = data;
    const createdBy = currentUser.userId;
    const userRole = await getCurrentUserRole(createdBy, tx);

    if (!userRole) {
      throw new Error('Forbidden: You do not have a role assigned.');
    }

    if (!SYSTEM_ROLES.includes(userRole.name)) {
      let userOrganizationId;
      if (userRole.name === ROLE_ORGANIZATION_ADMIN) {
        const organization = await tx.organization.findUnique({ where: { user_id: createdBy } });
        userOrganizationId = organization?.id;
      } else if (userRole.entity_type === AppEntityType.organization && userRole.entity_id) {
        userOrganizationId = userRole.entity_id;
      }

      if (!userOrganizationId) {
        throw new Error('Forbidden: You are not associated with an organization to create a site for.');
      }
      // Force site to be created under the user's organization
      organization_id = userOrganizationId;
    }

    await validateUserUniqueness(tx, { email, phone });

    if (organization_id) {
      const organization = await tx.organization.findUnique({
        where: { id: organization_id },
      });
      if (!organization) {
        throw new Error('Organization not found');
      }
    }

    // Get site_manager role
    const siteRole = await tx.role.findFirst({
      where: {
        name: ROLE_SITE_MANAGER,
        entity_type: AppEntityType.site,
        entity_id: null,
      },
    });

    if (!siteRole) {
      throw new Error('Site manager role not found');
    }

    // Hash password
    const hashedPassword = await argon2.hash(password);

    // Create user with site_manager role
    const user = await tx.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone,
        role_id: siteRole.id,
        created_by: createdBy,
      },
    });

    // Create site
    const site = await tx.site.create({
      data: {
        user_id: user.id,
        organization_id: organization_id,
        created_by: createdBy,
        address,
        contact_person_name,
        contact_person_phone,
        contact_person_email,
        contact_person_location,
        is_active,
      },
      include: SITE_INCLUDE,
    });

    return site;
  });
};

/**
 * Update site
 */
export const updateSite = async (id, data) => {
  return prisma.$transaction(async (tx) => {
    // Check if site exists
    const site = await tx.site.findUnique({ where: { id } });
    if (!site) {
      throw new Error('Site not found');
    }

    // If organizationId is being updated, verify it exists
    if (data.organization_id) {
      const organization = await tx.organization.findUnique({
        where: { id: data.organization_id },
      });

      if (!organization) {
        throw new Error('Organization not found');
      }
    }

    // Update user details if provided
    await updateUserFromSite(tx, site.user_id, data);

    // Update site (remove email, phone and password from data as they're handled above)
    const { name, email, phone, password, ...siteData } = data;
    const updatedSite = await tx.site.update({
      where: { id },
      data: {
        ...siteData,
        updated_at: new Date(),
      },
      include: SITE_INCLUDE,
    });

    return updatedSite;
  });
};

/**
 * Delete site and all related data
 * - Deletes the site user
 * - Sets site_id to null for all patients associated with the site
 * - Sets site_id to null for all providers associated with the site
 * - Delinks all trials associated with the site
 * - Deletes all trial participants (delinks trials from participants)
 */

export const deleteSite = async (siteId) => {
  // Ensure site exists
  const site = await prisma.site.findUnique({
    where: { id: siteId },
    include: {
      user: true,
      trials: true,
    },
  });

  if (!site) {
    throw new Error("Site not found");
  }

  const siteUserId = site.user_id;

  if (!siteUserId) {
    throw new Error("Site User Data not found");
  }

  return await prisma.$transaction(async (tx) => {
    // 1. Unlink patients
    await tx.patient.updateMany({
      where: { site_id: siteId },
      data: { site_id: null },
    });

    // 2. Unlink providers
    await tx.provider.updateMany({
      where: { site_id: siteId },
      data: { site_id: null },
    });

    // 3. Disconnect trials (must be done one by one)
    for (const trial of site.trials) {
      await tx.trial.update({
        where: { id: trial.id },
        data: {
          sites: {
            disconnect: { id: siteId },
          },
        },
      });
    }

    // 4. Delete site (safe now)
    await tx.site.delete({
      where: { id: siteId },
    });

    // 5. Delete associated user
    await tx.user.delete({
        where: { id: siteUserId },
    });

    return { message: "Site deleted successfully" };
  });
};
