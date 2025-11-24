import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

/**
 * Get all sites
 * @param {string} organizationId - Optional organization ID filter
 * @param {string} currentUserId - Current logged-in user ID
 * @param {string} currentUserRole - Current user's role name
 */
export const getAllSites = async (organizationId = null, currentUserId = null, currentUserRole = null) => {
  const where = {};
  
  // If user is organization_admin, only show sites belonging to their organization
  if (currentUserRole === 'organization_admin' && currentUserId) {
    const userOrganization = await prisma.organization.findUnique({
      where: { user_id: currentUserId },
    });
    if (userOrganization) {
      where.organization_id = userOrganization.id;
    } else {
      // If organization user doesn't have an organization, return empty
      return [];
    }
  } else if (organizationId) {
    // If super_admin or app_manager, allow filtering by organization_id
    where.organization_id = organizationId;
  }
  // If user is site_manager, they can only see their own site (handled in getById)
  // If user is provider, they can only see their own site (handled in getById)

  return await prisma.site.findMany({
    where,
    include: {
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
    },
    orderBy: { created_at: 'desc' },
  });
};

/**
 * Get site by ID
 */
export const getSiteById = async (id) => {
  const site = await prisma.site.findUnique({
    where: { id },
    include: {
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
    },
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
    include: {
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
    },
  });
};

/**
 * Create a new site
 */
export const createSite = async (data, createdBy = null) => {
  const {
    name,
    email,
    password,
    phone,
    organization_id,
    address,
    contact_person_name,
    contact_person_phone,
    contact_person_email,
    contact_person_location,
    is_active,
  } = data;

  // Check if user with email already exists
  if (email) {
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }
  }

  // Check if user with phone already exists
  if (phone) {
    const existingUserByPhone = await prisma.user.findFirst({
      where: { phone },
    });

    if (existingUserByPhone) {
      throw new Error('User with this phone already exists');
    }
  }

  // If organizationId is provided, verify it exists
  if (organization_id) {
    const organization = await prisma.organization.findUnique({
      where: { id: organization_id },
    });

    if (!organization) {
      throw new Error('Organization not found');
    }
  }

  // Get site_manager role
  const siteRole = await prisma.role.findFirst({
    where: {
      name: 'site_manager',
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
  const user = await prisma.user.create({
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
  const site = await prisma.site.create({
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
    include: {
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
    },
  });

  return site;
};

/**
 * Update site
 */
export const updateSite = async (id, data) => {
  // Check if site exists
  const site = await getSiteById(id);

  // If organizationId is being updated, verify it exists
  if (data.organization_id) {
    const organization = await prisma.organization.findUnique({
      where: { id: data.organization_id },
    });

    if (!organization) {
      throw new Error('Organization not found');
    }
  }

  // Update user details if provided
  if (data.name || data.email || data.phone) {
    const userUpdateData = {};
    if (data.email) {
      // Check if email is already taken by another user
      const existingUser = await prisma.user.findUnique({
        where: { email: data.email },
      });
      if (existingUser && existingUser.id !== site.user_id) {
        throw new Error('Email already exists');
      }
      userUpdateData.email = data.email;
    }
    if (data.phone !== undefined) {
      // Check if phone is already taken by another user
      if (data.phone) {
        const existingUser = await prisma.user.findFirst({
          where: { phone: data.phone },
        });
        if (existingUser && existingUser.id !== site.user_id) {
          throw new Error('Phone already exists');
        }
      }
      userUpdateData.phone = data.phone;
    }
    if (data.name) {
      userUpdateData.name = data.name;
    }
    
    await prisma.user.update({
      where: { id: site.user_id },
      data: userUpdateData,
    });
  }

  // Update site (remove email and phone from data as they're handled above)
  const { name, email, phone, ...siteData } = data;
  const updatedSite = await prisma.site.update({
    where: { id },
    data: {
      ...siteData,
      updated_at: new Date(),
    },
    include: {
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
    },
  });

  return updatedSite;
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

