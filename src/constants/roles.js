export const ROLE_SUPER_ADMIN = 'super_admin';
export const ROLE_APP_MANAGER = 'app_manager';
export const ROLE_USER = 'user';
export const ROLE_ORGANIZATION_ADMIN = 'organization_admin';
export const ROLE_SPONSOR_ADMIN = 'sponsor_admin';
export const ROLE_SITE_MANAGER = 'site_manager';
export const ROLE_PROVIDER = 'provider';

export const SYSTEM_ROLES = [ROLE_SUPER_ADMIN, ROLE_APP_MANAGER];

export const ALL_ROLES = [
    ROLE_SUPER_ADMIN,
    ROLE_APP_MANAGER,
    ROLE_USER,
    ROLE_ORGANIZATION_ADMIN,
    ROLE_SPONSOR_ADMIN,
    ROLE_SITE_MANAGER,
    ROLE_PROVIDER,
];

// The user provided two different lists of system roles. I will use the more inclusive one for EXCLUDED_ROLES.
// System roles: super_admin, app_manager
// System roles: 'super_admin', 'user', 'organization_admin', 'sponsor_admin', 'site_manager', 'provider'
// I will assume the second list is the one to be used for the EXCLUDED_ROLES.
export const EXCLUDED_ROLES = [
    ROLE_SUPER_ADMIN,
    ROLE_USER,
    ROLE_ORGANIZATION_ADMIN,
    ROLE_SPONSOR_ADMIN,
    ROLE_SITE_MANAGER,
    ROLE_PROVIDER,
];
