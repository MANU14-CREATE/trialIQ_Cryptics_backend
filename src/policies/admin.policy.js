import { SYSTEM_ROLES } from '../constants/roles.js';
import { getCurrentUserRole } from '../services/user.service.js';

export const authorizeAdminOnly = async (user) => {
    const currentUserId = user?.userId;
    if (!currentUserId) {
        throw new Error('Unauthorized');
    }

    const currentUserRole = await getCurrentUserRole(currentUserId);
    if (!currentUserRole) {
        throw new Error('Forbidden: You do not have a role assigned.');
    }

    const { name: roleName } = currentUserRole;

    if (!SYSTEM_ROLES.includes(roleName)) {
        throw new Error('Forbidden: You do not have permission to perform this action.');
    }

    return { authorized: true };
};
