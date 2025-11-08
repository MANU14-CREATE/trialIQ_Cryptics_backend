import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all organizations
 */
export const getAllOrganizations = async () => {
  return await prisma.organization.findMany({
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
 * Get organization by ID
 */
export const getOrganizationById = async (id) => {
  const organization = await prisma.organization.findUnique({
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
      createdBy: {
        select: {
          id: true,
          email: true,
          phone: true,
        },
      },
    },
  });

  if (!organization) {
    throw new Error('Organization not found');
  }

  return organization;
};

/**
 * Get organization by user ID
 */
export const getOrganizationByUserId = async (userId) => {
  return await prisma.organization.findUnique({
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
 * Create a new organization
 */
export const createOrganization = async (userId, createdBy = null) => {
  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Check if user already has an organization
  const existingOrganization = await prisma.organization.findUnique({
    where: { user_id: userId },
  });

  if (existingOrganization) {
    throw new Error('User already has an organization');
  }

  // Check if user belongs to another entity
  const hasOtherEntity = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      sponsor: true,
      site: true,
      provider: true,
    },
  });

  if (hasOtherEntity.sponsor || hasOtherEntity.site || hasOtherEntity.provider) {
    throw new Error('User already belongs to another entity');
  }

  // Create organization
  const organization = await prisma.organization.create({
    data: {
      user_id: userId,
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
      createdBy: {
        select: {
          id: true,
          email: true,
          phone: true,
        },
      },
    },
  });

  return organization;
};

/**
 * Delete organization
 */
export const deleteOrganization = async (id) => {
  // Check if organization exists
  await getOrganizationById(id);

  await prisma.organization.delete({
    where: { id },
  });
};

