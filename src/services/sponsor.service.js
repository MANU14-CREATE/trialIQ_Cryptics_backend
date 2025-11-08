import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all sponsors
 */
export const getAllSponsors = async () => {
  return await prisma.sponsor.findMany({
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
 * Get sponsor by ID
 */
export const getSponsorById = async (id) => {
  const sponsor = await prisma.sponsor.findUnique({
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

  if (!sponsor) {
    throw new Error('Sponsor not found');
  }

  return sponsor;
};

/**
 * Get sponsor by user ID
 */
export const getSponsorByUserId = async (userId) => {
  return await prisma.sponsor.findUnique({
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
 * Create a new sponsor
 */
export const createSponsor = async (userId, createdBy = null) => {
  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Check if user already has a sponsor
  const existingSponsor = await prisma.sponsor.findUnique({
    where: { user_id: userId },
  });

  if (existingSponsor) {
    throw new Error('User already has a sponsor');
  }

  // Check if user belongs to another entity
  const hasOtherEntity = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: true,
      site: true,
      provider: true,
    },
  });

  if (hasOtherEntity.organization || hasOtherEntity.site || hasOtherEntity.provider) {
    throw new Error('User already belongs to another entity');
  }

  // Create sponsor
  const sponsor = await prisma.sponsor.create({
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

  return sponsor;
};

/**
 * Delete sponsor
 */
export const deleteSponsor = async (id) => {
  // Check if sponsor exists
  await getSponsorById(id);

  await prisma.sponsor.delete({
    where: { id },
  });
};

