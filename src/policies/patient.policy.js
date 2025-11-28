import { AppEntityType, PrismaClient } from '@prisma/client';
import {
  ROLE_ORGANIZATION_ADMIN,
  ROLE_SITE_MANAGER,
  SYSTEM_ROLES,
} from '../constants/roles.js';
import { getCurrentUserRole } from '../services/user.service.js';

const prisma = new PrismaClient();

class PatientPolicy {
  async can(user, action, patient = null) {
    const userRole = await getCurrentUserRole(user.userId);

    // System admins can do anything.
    if (SYSTEM_ROLES.includes(userRole.name)) {
      return true;
    }

    switch (action) {
      case 'create': return true;
      case 'show':
      case 'update':
      case 'delete': return this.isAllowed(userRole, patient);
      default: return false;
    }
  }

  async isAllowed(userRole, patient) {
    if (!patient || !patient.site_id) {
      // If patient is not linked to a site, only super/app admins can manage.
      // This was already handled by the initial SYSTEM_ROLES check, but as a safeguard.
      return false;
    }

    // Site managers can manage patients in their own site.
    if (userRole.name === ROLE_SITE_MANAGER) {
      const userSite = await prisma.site.findUnique({ where: { user_id: user.userId } });
      return userSite?.id === patient.site_id;
    }

    // Organization admins can manage patients in sites belonging to their organization.
    if (userRole.name === ROLE_ORGANIZATION_ADMIN) {
      const userOrg = await prisma.organization.findUnique({
        where: { user_id: user.userId },
        include: { sites: { select: { id: true } } },
      });
      const siteIds = userOrg?.sites.map((s) => s.id) || [];
      return siteIds.includes(patient.site_id);
    }

    // Handle custom roles
    if (userRole.entity_type === AppEntityType.organization && userRole.entity_id) {
      const org = await prisma.organization.findUnique({
        where: { id: userRole.entity_id },
        include: { sites: { select: { id: true } } },
      });
      const siteIds = org?.sites.map((s) => s.id) || [];
      return siteIds.includes(patient.site_id);
    }

    if (userRole.entity_type === AppEntityType.site && userRole.entity_id) {
      return userRole.entity_id === patient.site_id;
    }

    return false;
  }
}

export default new PatientPolicy();
