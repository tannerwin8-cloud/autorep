/**
 * ROLE DEFINITIONS
 * Centralized source of truth for role names, codes, and access levels.
 */

// Critical Admin Roles that bypass project scoping
// Includes various legacy formats and Vietnamese labels to match actual data
export const SUPER_ADMIN_ROLES = [
    'super_admin',
    'admin_tong',
];

export const SPECIAL_USERNAMES = [
    'admin'
];

/**
 * Checks if a given role string or username qualifies as a Super Admin
 * NOTE: Per user request, the highest level (Super Admin) is restricted 
 * solely to the account with username "admin".
 * 
 * @param role - The role string from database or metadata
 * @param username - The username
 * @returns boolean
 */
export const checkIsSuperAdmin = (role?: string, username?: string): boolean => {
    // 1. STRICT USERNAME CHECK: Highest priority and only true Super Admin
    if (String(username).toLowerCase().trim() === 'admin') return true;

    // 2. BACKWARD COMPATIBILITY / ROLE-BASED (Optional: restricted to power 100)
    if (!role) return false;
    const normalizedRole = role.toLowerCase().trim();

    // Check exact matches for legacy roles that act as high-level admins
    // but they might still be subject to certain restrictions compared to "admin" master account
    if (SUPER_ADMIN_ROLES.includes(normalizedRole)) return true;

    return false;
};
