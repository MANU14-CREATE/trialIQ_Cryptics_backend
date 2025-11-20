import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

/**
 * Get all providers
 * @param {string} siteId - Optional site ID filter
 * @param {string} currentUserId - Current logged-in user ID
 * @param {string} currentUserRole - Current user's role name
 */
export const getAllProviders = async (siteId = null, currentUserId = null, currentUserRole = null) => {
  const where = {};
  
  // If user is organization_admin, only show providers from sites under their organization
  if (currentUserRole === 'organization_admin' && currentUserId) {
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
  else if (currentUserRole === 'site_manager' && currentUserId) {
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
      site: true,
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
 * Get provider by ID
 */
export const getProviderById = async (id) => {
  const provider = await prisma.provider.findUnique({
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
      site: true,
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
      site: true,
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
 * Create a new provider
 */
export const createProvider = async (name, email, password, phone, siteId = null, speciality = null, is_active = true, createdBy = null) => {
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

  // If siteId is provided, verify it exists
  if (siteId) {
    const site = await prisma.site.findUnique({
      where: { id: siteId },
    });

    if (!site) {
      throw new Error('Site not found');
    }
  }

  // Get provider role
  const providerRole = await prisma.role.findFirst({
    where: {
      name: 'provider',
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
  const user = await prisma.user.create({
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
  const provider = await prisma.provider.create({
    data: {
      user_id: user.id,
      site_id: siteId,
      speciality,
      is_active,
      created_by: createdBy,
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
      site: true,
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

  return provider;
};

/**
 * Update provider
 */
export const updateProvider = async (id, data) => {
  // Check if provider exists
  const provider = await getProviderById(id);

  // If siteId is being updated, verify it exists
  if (data.site_id) {
    const site = await prisma.site.findUnique({
      where: { id: data.site_id },
    });

    if (!site) {
      throw new Error('Site not found');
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
      if (existingUser && existingUser.id !== provider.user_id) {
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
        if (existingUser && existingUser.id !== provider.user_id) {
          throw new Error('Phone already exists');
        }
      }
      userUpdateData.phone = data.phone;
    }
    if (data.name) {
      userUpdateData.name = data.name;
    }
    
    await prisma.user.update({
      where: { id: provider.user_id },
      data: userUpdateData,
    });
  }

  // Update provider (remove email and phone from data as they're handled above)
  const { name, email, phone, ...providerData } = data;
  const updatedProvider = await prisma.provider.update({
    where: { id },
    data: {
      ...providerData,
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
      site: true,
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

  return updatedProvider;
};

/**
 * Delete provider
 */
export const deleteProvider = async (id) => {
  // Check if provider exists
  await getProviderById(id);

  await prisma.provider.delete({
    where: { id },
  });
};
