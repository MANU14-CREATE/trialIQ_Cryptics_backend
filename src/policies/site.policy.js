import { AppEntityType, PrismaClient } from '@prisma/client';
import { ROLE_ORGANIZATION_ADMIN, SYSTEM_ROLES } from '../constants/roles.js';
import { getCurrentUserRole } from '../services/user.service.js';

const prisma = new PrismaClient();

// If super_admin or app_manager, allow filtering by organization_id
// If user is organization_admin, only show sites belonging to their organization
// If user has a custom role for an organization, only show sites for that organization
export const applyPolicy = async (user, sites) => {
    const dbUser = await prisma.user.findUnique({
        where: { id: user.userId },
        include: { role: true },
    });

    if (!dbUser?.role) {
        return [];
    }

    const { role } = dbUser;
    const userRoleName = role.name;

    if (SYSTEM_ROLES.includes(userRoleName)) {
        return sites;
    }

    if (userRoleName === ROLE_ORGANIZATION_ADMIN) {
        const userOrganization = await prisma.organization.findUnique({
            where: { user_id: user.userId },
        });
        if (userOrganization) {
            return sites.filter(site => site.organization_id === userOrganization.id);
        }
        return [];
    }

    // Handle custom organization roles
    if (role.entity_type === AppEntityType.organization && role.entity_id) {
        return sites.filter(site => site.organization_id === role.entity_id);
    }

    return [];
};

export const authorizeSiteAction = async (user, site = null) => {
    const currentUserId = user?.userId;
    if (!currentUserId) {
        throw new Error('Unauthorized');
    }

    const currentUserRole = await getCurrentUserRole(currentUserId);
    if (!currentUserRole) {
        throw new Error('Forbidden: You do not have a role assigned.');
    }

    const { name: roleName, entity_type, entity_id } = currentUserRole;

    if (SYSTEM_ROLES.includes(roleName)) {
        return { authorized: true };
    }

    let userOrganizationId;
    if (roleName === ROLE_ORGANIZATION_ADMIN) {
        const organization = await prisma.organization.findUnique({
            where: { user_id: currentUserId },
        });
        userOrganizationId = organization?.id;
    } else if (entity_type === AppEntityType.organization && entity_id) {
        userOrganizationId = entity_id;
    }

    if (!userOrganizationId) {
        throw new Error('Forbidden: You are not associated with an organization.');
    }

    // If a site is provided (for update/delete), check its organization
    if (site) {
        if (site.organization_id !== userOrganizationId) {
            throw new Error('Forbidden: You can only manage sites from your own organization.');
        }
    }

    return { authorized: true, organizationId: userOrganizationId };
};

