import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';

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
    },
  });
};

/**
 * Create a new organization
 */
export const createOrganization = async (data, createdBy = null) => {
  const {
    name,
    email,
    password,
    phone,
    address,
    description,
    contact_person_name,
    contact_person_phone,
    contact_person_email,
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

  // Get organization_admin role
  const orgRole = await prisma.role.findFirst({
    where: {
      name: 'organization_admin',
      entity_type: AppEntityType.organization,
      entity_id: null,
    },
  });

  if (!orgRole) {
    throw new Error('Organization admin role not found');
  }

  // Hash password
  const hashedPassword = await argon2.hash(password);

  // Create user with organization_admin role
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      phone,
      role_id: orgRole.id,
      created_by: createdBy,
    },
  });

  // Create organization
  const organization = await prisma.organization.create({
    data: {
      user_id: user.id,
      created_by: createdBy,
      address,
      description,
      contact_person_name,
      contact_person_phone,
      contact_person_email,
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

  return organization;
};

/**
 * Update a new organization
 */
export const updateOrganization = async (organizationId, data) => {
  const {
    name,
    phone,
    address,
    description,
    contact_person_name,
    contact_person_phone,
    contact_person_email,
    is_active,
  } = data;

  const organization = await getOrganizationById(organizationId);

  // eslint-disable-next-line prefer-const
  let userDataToUpdate = { name, phone };

  await prisma.user.update({
    where: { id: organization.user_id },
    data: userDataToUpdate,
  });

  const organizationDataToUpdate = {
    address,
    description,
    contact_person_name,
    contact_person_phone,
    contact_person_email,
    is_active,
  };

  const updatedOrganization = await prisma.organization.update({
    where: { id: organizationId },
    data: organizationDataToUpdate,
  });

  return updatedOrganization;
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
