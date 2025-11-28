import { AppEntityType, PrismaClient } from '@prisma/client';
import {
  ROLE_ORGANIZATION_ADMIN,
  ROLE_SITE_MANAGER,
  ROLE_SPONSOR_ADMIN,
  SYSTEM_ROLES,
} from '../constants/roles.js';
import { getCurrentUserRole } from '../services/user.service.js';

const prisma = new PrismaClient();

class TrialPolicy {
  async can(user, action, trial = null) {
    const userRole = await getCurrentUserRole(user.userId);

    // System admins can do anything.
    if (SYSTEM_ROLES.includes(userRole.name)) {
      return true;
    }

    switch (action) {
      case 'create': return true;
      case 'show':
      case 'update':
      case 'delete': return this.isAllowed(user, trial, userRole);
      default: return false;
    }
  }

  async isAllowed(user, trial, userRole) {
    if (!trial) {
      return false;
    }

    // Site managers can manage trials in their own site.
    if (userRole.name === ROLE_SITE_MANAGER) {
      const userSite = await prisma.site.findUnique({ where: { user_id: user.userId } });
      const trialSites = await prisma.trial.findFirst({
        where: {
          id: trial.id,
          sites: {
            some: {
              id: userSite.id,
            }
          }
        }
      });
      return !!trialSites;
    }

    // Organization admins can manage trials in sites belonging to their organization.
    if (userRole.name === ROLE_ORGANIZATION_ADMIN) {
      const userOrg = await prisma.organization.findUnique({
        where: { user_id: user.userId },
        include: { sites: { select: { id: true } } },
      });
      const siteIds = userOrg?.sites.map(s => s.id) || [];
      const trialSites = await prisma.trial.findFirst({
        where: {
          id: trial.id,
          sites: {
            some: {
              id: {
                in: siteIds
              }
            }
          }
        }
      });
      return !!trialSites;
    }

    // Sponsor admins can manage trials they are sponsoring.
    if (userRole.name === ROLE_SPONSOR_ADMIN) {
      const userSponsor = await prisma.sponsor.findUnique({ where: { user_id: user.userId } });
      const trialSponsors = await prisma.trialSponsor.findFirst({
        where: {
          trial_id: trial.id,
          sponsor_id: userSponsor.id,
        }
      });
      return !!trialSponsors;
    }

    // Handle custom roles
    if (userRole.entity_type === AppEntityType.organization && userRole.entity_id) {
      const org = await prisma.organization.findUnique({
        where: { id: userRole.entity_id },
        include: { sites: { select: { id: true } } },
      });
      const siteIds = org?.sites.map(s => s.id) || [];
      const trialSites = await prisma.trial.findFirst({
        where: {
          id: trial.id,
          sites: {
            some: {
              id: {
                in: siteIds
              }
            }
          }
        }
      });
      return !!trialSites;
    }

    if (userRole.entity_type === AppEntityType.site && userRole.entity_id) {
      const trialSites = await prisma.trial.findFirst({
        where: {
          id: trial.id,
          sites: {
            some: {
              id: userRole.entity_id
            }
          }
        }
      });
      return !!trialSites;
    }

    if (userRole.entity_type === AppEntityType.sponsor && userRole.entity_id) {
        const trialSponsors = await prisma.trialSponsor.findFirst({
            where: {
                trial_id: trial.id,
                sponsor_id: userRole.entity_id,
            }
        });
        return !!trialSponsors;
    }

    return false;
  }
}

export default new TrialPolicy();
