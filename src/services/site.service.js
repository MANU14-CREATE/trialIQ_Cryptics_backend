import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all sites
 */
export const getAllSites = async (organizationId = null) => {
  const where = {};
  if (organizationId) {
    where.organization_id = organizationId;
  }

  return await prisma.site.findMany({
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
      organization: true,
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
 * Get site by ID
 */
export const getSiteById = async (id) => {
  const site = await prisma.site.findUnique({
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
      organization: true,
      createdBy: {
        select: {
          id: true,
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
export const createSite = async (userId, organizationId = null, createdBy = null) => {
  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Check if user already has a site
  const existingSite = await prisma.site.findUnique({
    where: { user_id: userId },
  });

  if (existingSite) {
    throw new Error('User already has a site');
  }

  // Check if user belongs to another entity
  const hasOtherEntity = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: true,
      sponsor: true,
      provider: true,
    },
  });

  if (hasOtherEntity.organization || hasOtherEntity.sponsor || hasOtherEntity.provider) {
    throw new Error('User already belongs to another entity');
  }

  // If organizationId is provided, verify it exists
  if (organizationId) {
    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
    });

    if (!organization) {
      throw new Error('Organization not found');
    }
  }

  // Create site
  const site = await prisma.site.create({
    data: {
      user_id: userId,
      organization_id: organizationId,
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
      organization: true,
      createdBy: {
        select: {
          id: true,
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
  await getSiteById(id);

  // If organizationId is being updated, verify it exists
  if (data.organization_id) {
    const organization = await prisma.organization.findUnique({
      where: { id: data.organization_id },
    });

    if (!organization) {
      throw new Error('Organization not found');
    }
  }

  // Update site
  const updatedSite = await prisma.site.update({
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
      organization: true,
      createdBy: {
        select: {
          id: true,
          email: true,
          phone: true,
        },
      },
    },
  });

  return updatedSite;
};

/**
 * Delete site
 */
export const deleteSite = async (id) => {
  // Check if site exists
  await getSiteById(id);

  await prisma.site.delete({
    where: { id },
  });
};

