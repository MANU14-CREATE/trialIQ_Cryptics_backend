import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';
import { ROLE_SPONSOR_ADMIN } from '../constants/roles.js';
import { updateUserFromSite, validateUserUniqueness } from './user.service.js';

const prisma = new PrismaClient();

const SPONSOR_INCLUDE = {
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
};


/**
 * Get all sponsors
 */
export const getAllSponsors = async () => {
  return await prisma.sponsor.findMany({
    include: SPONSOR_INCLUDE,
    orderBy: { created_at: 'desc' },
  });
};

/**
 * Get sponsor by ID
 */
export const getSponsorById = async (id) => {
  const sponsor = await prisma.sponsor.findUnique({
    where: { id },
    include: SPONSOR_INCLUDE,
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
    include: SPONSOR_INCLUDE,
  });
};

/**
 * Create a new sponsor
 */
export const createSponsor = async (data, currentUser) => {
  const { name, email, password, phone, address, is_active = true } = data;
  const createdBy = currentUser.userId;

  return prisma.$transaction(async (tx) => {
    // Check if user with email/phone already exists
    await validateUserUniqueness(tx, { email, phone });

    // Get sponsor_admin role
    const sponsorRole = await tx.role.findFirst({
      where: {
        name: ROLE_SPONSOR_ADMIN,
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
    const user = await tx.user.create({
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
    const sponsor = await tx.sponsor.create({
      data: {
        user_id: user.id,
        address,
        is_active,
        created_by: createdBy,
      },
      include: SPONSOR_INCLUDE,
    });

    return sponsor;
  });
};

/**
 * Update sponsor
 */
export const updateSponsor = async (id, data) => {
  return prisma.$transaction(async (tx) => {
    const sponsor = await tx.sponsor.findUnique({ where: { id } });
    if (!sponsor) {
        throw new Error('Sponsor not found');
    }

    // Update user details if provided
    await updateUserFromSite(tx, sponsor.user_id, data);

    // Update sponsor (remove name, email, phone and password from data as they're handled above)
    const { name, email, phone, password, ...sponsorData } = data;

    const updatedSponsor = await tx.sponsor.update({
      where: { id },
      data: {
        ...sponsorData,
        updated_at: new Date(),
      },
      include: SPONSOR_INCLUDE,
    });

    return updatedSponsor;
  });
};

/**
 * Delete sponsor and all related data
 * - Deletes the sponsor user
 * - Sets sponsor_id to null for all trials associated with the sponsor
 * - Deletes all trial participants (delinks trials from participants)
 * - Deletes sponsor documents
 */
/**
 * Delete sponsor and clean up all related data (safe, transactional)
 */
export const deleteSponsor = async (id) => {
  // Ensure sponsor exists and fetch user_id
  const sponsor = await prisma.sponsor.findUnique({
    where: { id },
    select: {
      id: true,
      user_id: true,
    },
  });

  if (!sponsor) {
    throw new Error('Sponsor not found');
  }

  const userId = sponsor.user_id;

  if (!userId) {
    throw new Error('Sponsor User Data not found');
  }

  return await prisma.$transaction(async (tx) => {
    const sponsorId = sponsor.id;

    // 1) Get trial ids linked to this sponsor via explicit join table TrialSponsor
    const trialLinks = await tx.trialSponsor.findMany({
      where: { sponsor_id: sponsorId },
      select: { trial_id: true },
    });
    const trialIds = trialLinks.map(t => t.trial_id);

    // If you have trial-participant model, delete participants first.
    // NOTE: your schema does not show a TrialParticipant model, so this step is skipped.
    // If you do have it under a different name, delete those rows here using trialIds.

    // 2) Delete TrialSponsor join rows (disconnect sponsor from trials)
    await tx.trialSponsor.deleteMany({
      where: { sponsor_id: sponsorId },
    });

    // 3) Delete sponsor documents
    await tx.sponsorDocument.deleteMany({
      where: { sponsor_id: sponsorId },
    });

    // 4) Find sponsor-scoped roles (Role.entity_type = sponsor, Role.entity_id = sponsor.id)
    const sponsorRoles = await tx.role.findMany({
      where: {
        entity_type: AppEntityType.sponsor,
        entity_id: sponsorId,
      },
      select: { id: true },
    });
    const roleIds = sponsorRoles.map(r => r.id);

    // 5) Delete role permissions for those roles (if any)
    if (roleIds.length > 0) {
      await tx.rolePermission.deleteMany({
        where: { role_id: { in: roleIds } },
      });

      // 6) Delete the roles themselves
      await tx.role.deleteMany({
        where: { id: { in: roleIds } },
      });
    }

    // 7) Delete the sponsor record
    await tx.sponsor.delete({
      where: { id: sponsorId },
    });

    // 8) Delete the associated user account
    // Note: Sponsor.user relation has onDelete: Cascade (user -> sponsor). Deleting sponsor does NOT automatically delete user,
    // so we explicitly delete the user here.
    await tx.user.delete({
      where: { id: userId },
    });

    return { message: 'Sponsor deleted successfully' };
  });
};
