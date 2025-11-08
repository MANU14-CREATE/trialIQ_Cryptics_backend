import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all providers
 */
export const getAllProviders = async (siteId = null) => {
  const where = {};
  if (siteId) {
    where.site_id = siteId;
  }

  return await prisma.provider.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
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
export const createProvider = async (userId, siteId = null, createdBy = null) => {
  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Check if user already has a provider
  const existingProvider = await prisma.provider.findUnique({
    where: { user_id: userId },
  });

  if (existingProvider) {
    throw new Error('User already has a provider');
  }

  // Check if user belongs to another entity
  const hasOtherEntity = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: true,
      sponsor: true,
      site: true,
    },
  });

  if (hasOtherEntity.organization || hasOtherEntity.sponsor || hasOtherEntity.site) {
    throw new Error('User already belongs to another entity');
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

  // Create provider
  const provider = await prisma.provider.create({
    data: {
      user_id: userId,
      site_id: siteId,
      created_by: createdBy,
    },
    include: {
      user: {
        select: {
          id: true,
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
  await getProviderById(id);

  // If siteId is being updated, verify it exists
  if (data.site_id) {
    const site = await prisma.site.findUnique({
      where: { id: data.site_id },
    });

    if (!site) {
      throw new Error('Site not found');
    }
  }

  // Update provider
  const updatedProvider = await prisma.provider.update({
    where: { id },
    data: {
      ...data,
      updated_at: new Date(),
    },
    include: {
      user: {
        select: {
          id: true,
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

