import { AppEntityType, PrismaClient } from '@prisma/client';
import {
  ROLE_ORGANIZATION_ADMIN,
  ROLE_SITE_MANAGER,
  SYSTEM_ROLES,
} from '../constants/roles.js';
import { getCurrentUserRole } from '../services/user.service.js';

const prisma = new PrismaClient();

class ProviderPolicy {
  async can(user, action, provider = null) {
    const userRole = await getCurrentUserRole(user.userId);
    
    // System admins can do anything.
    if (SYSTEM_ROLES.includes(userRole.name)) {
      return true;
    }

    switch (action) {
      case 'create': return true;
      case 'show':
      case 'update':
      case 'delete': return this.isAllowed(user, provider);
      default: return false;
    }
  }

  async isAllowed(user, provider) {
    if (!provider || !provider.site_id) {
      // If provider is not linked to a site, only super/app admins can manage.
      // This was already handled, but as a safeguard.
      return false;
    }

    // Site managers can manage providers in their own site.
    if (user.role.name === ROLE_SITE_MANAGER) {
      const userSite = await prisma.site.findUnique({ where: { user_id: user.id } });
      return userSite?.id === provider.site_id;
    }

    // Organization admins can manage providers in sites belonging to their organization.
    if (user.role.name === ROLE_ORGANIZATION_ADMIN) {
      const userOrg = await prisma.organization.findUnique({
        where: { user_id: user.id },
        include: { sites: { select: { id: true } } },
      });
      const siteIds = userOrg?.sites.map(s => s.id) || [];
      return siteIds.includes(provider.site_id);
    }

    // Handle custom roles
    if (user.role.entity_type === AppEntityType.organization && user.role.entity_id) {
      const org = await prisma.organization.findUnique({
        where: { id: user.role.entity_id },
        include: { sites: { select: { id: true } } },
      });
      const siteIds = org?.sites.map(s => s.id) || [];
      return siteIds.includes(provider.site_id);
    }

    if (user.role.entity_type === AppEntityType.site && user.role.entity_id) {
      return user.role.entity_id === provider.site_id;
    }

    return false;
  }
}

export default new ProviderPolicy();