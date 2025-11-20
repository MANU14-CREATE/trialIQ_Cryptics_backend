import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';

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
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      documents: true,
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
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      documents: true,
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
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      documents: true,
    },
  });
};

/**
 * Create a new sponsor
 */
export const createSponsor = async (
  name,
  email,
  password,
  phone,
  address,
  is_active,
  createdBy = null
) => {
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

  // Get sponsor_admin role
  const sponsorRole = await prisma.role.findFirst({
    where: {
      name: 'sponsor_admin',
      entity_type: AppEntityType.sponsor,
      entity_id: null,
    },
  });

  if (!sponsorRole) {
    throw new Error('Sponsor admin role not found');
  }

  // Hash password
  const hashedPassword = await argon2.hash(password);

  // Create user with sponsor_admin role
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      phone,
      role_id: sponsorRole.id,
      created_by: createdBy,
    },
  });

  // Create sponsor
  const sponsor = await prisma.sponsor.create({
    data: {
      user_id: user.id,
      address,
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
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      documents: true,
    },
  });

  return sponsor;
};

/**
 * Update sponsor
 */
export const updateSponsor = async (id, data) => {
  await getSponsorById(id);

  return await prisma.sponsor.update({
    where: { id },
    data,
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
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
      documents: true,
    },
  });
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
