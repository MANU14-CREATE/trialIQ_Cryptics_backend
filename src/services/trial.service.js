import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Create a new trial
 * @param {object} trialData
 * @param {object} user
 * @returns {Promise<object>}
 */
export const createTrial = async (trialData, user) => {
  const { name, description, start_date, end_date, status } = trialData;
  const creatorId = user.userId;

  const trial = await prisma.trial.create({
    data: {
      name,
      description,
      start_date,
      end_date,
      status,
      created_by: creatorId,
    },
  });

  return trial;
};

/**
 * Get all trials
 * @returns {Promise<object[]>}
 */
export const getAllTrials = async () => {
  return await prisma.trial.findMany({
    orderBy: { created_at: 'desc' },
    include: {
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
    }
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
    include: {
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
    }
  });

  if (!trial) {
    throw new Error('Trial not found');
  }

  return trial;
};

/**
 * Update trial
 * @param {string} trialId
 * @param {object} updateData
 * @returns {Promise<object>}
 */
export const updateTrial = async (trialId, updateData) => {
  const trial = await prisma.trial.findUnique({
    where: { id: trialId },
  });

  if (!trial) {
    throw new Error('Trial not found');
  }

  const updatedTrial = await prisma.trial.update({
    where: { id: trialId },
    data: {
      ...updateData,
      updated_at: new Date(),
    },
  });

  return updatedTrial;
};

/**
 * Delete trial
 * @param {string} trialId
 * @returns {Promise<void>}
 */
export const deleteTrial = async (trialId) => {
  const trial = await prisma.trial.findUnique({
    where: { id: trialId },
  });

  if (!trial) {
    throw new Error('Trial not found');
  }

  await prisma.trial.delete({
    where: { id: trialId },
  });
};

/**
 * Assign a sponsor to a trial
 * @param {string} trialId
 * @param {string} sponsorId
 * @param {boolean} can_edit
 * @returns {Promise<object>}
 */
export const assignSponsorToTrial = async (trialId, sponsorId, can_edit) => {
  const trial = await prisma.trial.findUnique({
    where: { id: trialId },
  });

  if (!trial) {
    throw new Error('Trial not found');
  }

  const sponsor = await prisma.sponsor.findUnique({
    where: { id: sponsorId },
  });

  if (!sponsor) {
    throw new Error('Sponsor not found');
  }

  const trialSponsor = await prisma.trialSponsor.create({
    data: {
      trial_id: trialId,
      sponsor_id: sponsorId,
      can_edit: can_edit,
    },
  });

  return trialSponsor;
};

/**
 * Assign a site to a trial
 * @param {string} trialId
 * @param {string} siteId
 * @returns {Promise<object>}
 */
export const assignSiteToTrial = async (trialId, siteId) => {
  const trial = await prisma.trial.findUnique({
    where: { id: trialId },
  });

  if (!trial) {
    throw new Error('Trial not found');
  }

  const site = await prisma.site.findUnique({
    where: { id: siteId },
  });

  if (!site) {
    throw new Error('Site not found');
  }

  const updatedTrial = await prisma.trial.update({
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
};
