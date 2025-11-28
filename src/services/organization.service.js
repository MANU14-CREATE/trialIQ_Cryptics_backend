import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';
import { ROLE_ORGANIZATION_ADMIN } from '../constants/roles.js';
import { updateUserFromSite, validateUserUniqueness } from './user.service.js';

const prisma = new PrismaClient();

const ORGANIZATION_INCLUDE = {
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
};

/**
 * Get all organizations
 */
export const getAllOrganizations = async () => {
  return await prisma.organization.findMany({
    include: ORGANIZATION_INCLUDE,
    orderBy: { created_at: 'desc' },
  });
};

/**
 * Get organization by ID
 */
export const getOrganizationById = async (id) => {
  const organization = await prisma.organization.findUnique({
    where: { id },
    include: ORGANIZATION_INCLUDE,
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
    include: ORGANIZATION_INCLUDE,
  });
};

/**
 * Create a new organization
 */
export const createOrganization = async (data, createdBy = null) => {
  return prisma.$transaction(async (tx) => {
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

    // Check if user with email/phone already exists
    await validateUserUniqueness(tx, { email, phone });

    // Get organization_admin role
    const orgRole = await tx.role.findFirst({
      where: {
        name: ROLE_ORGANIZATION_ADMIN,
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
    const user = await tx.user.create({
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
    const organization = await tx.organization.create({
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
      include: ORGANIZATION_INCLUDE,
    });

    return organization;
  });
};

/**
 * Update a new organization
 */
export const updateOrganization = async (organizationId, data) => {
  return prisma.$transaction(async (tx) => {
    const organization = await tx.organization.findUnique({ where: { id: organizationId } });
    if (!organization) {
      throw new Error('Organization not found');
    }

    // Update user details if provided
    await updateUserFromSite(tx, organization.user_id, data);

    // Update organization (remove name, email, phone and password from data as they're handled above)
    const { name, email, phone, password, ...organizationData } = data;

    const updatedOrganization = await tx.organization.update({
      where: { id: organizationId },
      data: {
        ...organizationData,
        updated_at: new Date(),
      },
      include: ORGANIZATION_INCLUDE,
    });

    return updatedOrganization;
  });
};

/**
 * Delete organization
 */
export const deleteOrganization = async (id) => {
  return prisma.$transaction(async (tx) => {
    // Check if organization exists
    const organization = await tx.organization.findUnique({ where: { id } });
    if (!organization) {
      throw new Error('Organization not found');
    }

    // First delete the organization
    await tx.organization.delete({
      where: { id },
    });

    // Then delete the associated user
    if (organization.user_id) {
      await tx.user.delete({
        where: { id: organization.user_id },
      });
    }
  });
};
