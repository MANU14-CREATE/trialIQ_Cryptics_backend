import { PrismaClient, AppEntityType } from '@prisma/client';
import {
  ROLE_ORGANIZATION_ADMIN,
  ROLE_SITE_MANAGER,
  ROLE_SPONSOR_ADMIN,
  SYSTEM_ROLES,
} from '../constants/roles.js';
import { getCurrentUserRole }from './user.service.js';

const prisma = new PrismaClient();

const TRIAL_INCLUDE = {
  sponsors: {
    include: {
      sponsor: {
        include: {
          user: true
        }
      }
    }
  },
  sites: {
    include: {
      user: true
    }
  }
};

/**
 * Get all trials
 * @returns {Promise<object[]>}
 */
export const getAllTrials = async (user) => {
  const userRole = await getCurrentUserRole(user.userId);

  if (SYSTEM_ROLES.includes(userRole.name)) {
    return await prisma.trial.findMany({
      orderBy: { created_at: 'desc' },
      include: TRIAL_INCLUDE,
    });
  }

  let whereClause = {};

  if (userRole.name === ROLE_SITE_MANAGER) {
    const userSite = await prisma.site.findUnique({ where: { user_id: user.id } });
    whereClause = {
      sites: {
        some: {
          id: userSite.id,
        },
      },
    };
  } else if (userRole.name === ROLE_ORGANIZATION_ADMIN) {
    const userOrg = await prisma.organization.findUnique({
      where: { user_id: user.id },
      include: { sites: { select: { id: true } } },
    });
    const siteIds = userOrg?.sites.map(s => s.id) || [];
    whereClause = {
      sites: {
        some: {
          id: {
            in: siteIds,
          },
        },
      },
    };
  } else if (userRole.name === ROLE_SPONSOR_ADMIN) {
    const userSponsor = await prisma.sponsor.findUnique({ where: { user_id: user.id } });
    whereClause = {
      sponsors: {
        some: {
          sponsor_id: userSponsor.id,
        },
      },
    };
  } else if (userRole.entity_type === AppEntityType.organization && userRole.entity_id) {
    const org = await prisma.organization.findUnique({
      where: { id: userRole.entity_id },
      include: { sites: { select: { id: true } } },
    });
    const siteIds = org?.sites.map(s => s.id) || [];
    whereClause = {
      sites: {
        some: {
          id: {
            in: siteIds,
          },
        },
      },
    };
  } else if (userRole.entity_type === AppEntityType.site && userRole.entity_id) {
    whereClause = {
      sites: {
        some: {
          id: userRole.entity_id,
        },
      },
    };
  } else if (userRole.entity_type === AppEntityType.sponsor && userRole.entity_id) {
    whereClause = {
      sponsors: {
        some: {
          sponsor_id: userRole.entity_id,
        },
      },
    };
  }

  return await prisma.trial.findMany({
    where: whereClause,
    orderBy: { created_at: 'desc' },
    include: TRIAL_INCLUDE,
  });
};

/**
 * Get trial by ID
 * @param {string} trialId
 * @returns {Promise<object>}
 */
export const getTrialById = async (trialId) => {
  const trial = await prisma.trial.findUnique({
    where: { id: trialId },
    include: TRIAL_INCLUDE,
  });

  if (!trial) {
    throw new Error('Trial not found');
  }

  return trial;
};

/**
 * Create a new trial
 * @param {object} trialData
 * @param {object} user
 * @returns {Promise<object>}
 */
export const createTrial = async (trialData, user) => {
  return prisma.$transaction(async (tx) => {
    const { nct_id, name, description, start_date, end_date, status } = trialData;
    const creatorId = user.userId;

    const trial = await tx.trial.create({
      data: {
        nct_id,
        name,
        description,
        start_date,
        end_date,
        status,
        created_by: creatorId,
      },
    });

    return trial;
  });
};

/**
 * Update trial
 * @param {string} trialId
 * @param {object} updateData
 * @returns {Promise<object>}
 */
export const updateTrial = async (trialId, updateData) => {
  return prisma.$transaction(async (tx) => {
    const trial = await tx.trial.findUnique({
      where: { id: trialId },
    });

    if (!trial) {
      throw new Error('Trial not found');
    }

    const updatedTrial = await tx.trial.update({
      where: { id: trialId },
      data: {
        ...updateData,
        updated_at: new Date(),
      },
    });

    return updatedTrial;
  });
};

/**
 * Delete a trial and all related relationships
 * - Deletes trial-sponsor relationships (TrialSponsor)
 * - Deletes trial-site relationships (_SiteToTrial)
 * - Deletes the trial
 */
export const deleteTrial = async (trialId) => {
  const trial = await prisma.trial.findUnique({
    where: { id: trialId },
  });

  if (!trial) {
    throw new Error("Trial not found");
  }

  try {
    await prisma.$transaction(async (tx) => {
      // 1) Disconnect all sites (removes join-table entries)
      await tx.trial.update({
        where: { id: trialId },
        data: {
          sites: { set: [] },
        },
      });

      // 2) Delete trial-sponsor relationships
      await tx.trialSponsor.deleteMany({
        where: { trial_id: trialId },
      });

      // 3) Delete the trial
      await tx.trial.delete({
        where: { id: trialId },
      });
    });

    return { success: true, message: "Trial deleted successfully" };
  } catch (error) {
    throw new Error(`Failed to delete trial: ${error.message}`);
  }
};


/**
 * Assign a sponsor to a trial
 * @param {string} trialId
 * @param {string} sponsorId
 * @param {boolean} can_edit
 * @returns {Promise<object>}
 */
export const assignSponsorToTrial = async (trialId, sponsorId, can_edit) => {
  return prisma.$transaction(async (tx) => {
    const trial = await tx.trial.findUnique({
      where: { id: trialId },
    });

    if (!trial) {
      throw new Error('Trial not found');
    }

    const sponsor = await tx.sponsor.findUnique({
      where: { id: sponsorId },
    });

    if (!sponsor) {
      throw new Error('Sponsor not found');
    }

    const trialSponsor = await tx.trialSponsor.create({
      data: {
        trial_id: trialId,
        sponsor_id: sponsorId,
        can_edit: can_edit,
      },
    });

    return trialSponsor;
  });
};

/**
 * Assign a site to a trial
 * @param {string} trialId
 * @param {string} siteId
 * @returns {Promise<object>}
 */
export const assignSiteToTrial = async (trialId, siteId) => {
  return prisma.$transaction(async (tx) => {
    const trial = await tx.trial.findUnique({
      where: { id: trialId },
    });

    if (!trial) {
      throw new Error('Trial not found');
    }

    const site = await tx.site.findUnique({
      where: { id: siteId },
    });

    if (!site) {
      throw new Error('Site not found');
    }

    const updatedTrial = await tx.trial.update({
      where: { id: trialId },
      data: {
        sites: {
          connect: {
            id: siteId,
          },
        },
      },
    });

    return updatedTrial;
  });
};