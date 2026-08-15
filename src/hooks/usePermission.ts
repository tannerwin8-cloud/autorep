import { useEffect, useState } from 'react';
import { PERMISSIONS, ROLE_PERMISSIONS, Permission } from '@/constants/permissions';
import { checkIsSuperAdmin } from '@/constants/roleDefinitions';

// Legacy Role Definitions for backward compatibility
export const ROLE_POWER: Record<string, number> = {
    'super_admin': 100,
    'admin': 100,
    'admin_tong': 100,
    'Admin Tổng': 100,
    'admin tổng': 100, // Lowercase variant
    'Quản trị viên': 100,
    'quản trị viên': 100,
    'project_admin': 50,
    'site_manager': 20,
    'warehouse_keeper': 15,
    'technician': 10,
    'observer': 5
};

export const ROLES = [
    { id: 'super_admin', label: 'Admin Tổng' },
    { id: 'admin_tong', label: 'Admin Tổng' },
    { id: 'project_admin', label: 'Admin Dự án' },
    { id: 'site_manager', label: 'Ban chỉ huy' },
    { id: 'warehouse_keeper', label: 'Thủ kho (Warehouse)' },
    { id: 'technician', label: 'Kỹ thuật viên' },
    { id: 'observer', label: 'Chế độ Xem (Read-Only)' }
];

export function usePermission() {
    const [user, setUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [userPermissions, setUserPermissions] = useState<Permission[]>([]);

    useEffect(() => {
        // Initial load from LocalStorage for immediate UI feedback
        const stored = localStorage.getItem('vincons_user');
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                setUser(parsed);

                // Merge permissions: Default Role + Specific User Permissions
                const roleKey = parsed.role || 'observer';
                // Try exact match, then lowercase
                const defaultPerms = ROLE_PERMISSIONS[roleKey] || ROLE_PERMISSIONS[roleKey.toLowerCase()] || [];
                const specificPerms = parsed.permissions || []; // Individual overrides if any

                // Deduplicate merged permissions
                const merged = Array.from(new Set([...defaultPerms, ...specificPerms]));
                setUserPermissions(merged);
            } catch (e) {
                console.error("Error parsing user from local storage", e);
            }
        }
        setLoading(false);
    }, []);

    /**
     * Helper to get power level safely (Case insensitive)
     */
    const getPower = (role?: string) => {
        if (!role) return 0;
        return ROLE_POWER[role] || ROLE_POWER[role.toLowerCase()] || 0;
    }

    /**
     * Core permission check function
     * @param permission The permission key to check
     * @param scopeId Optional project ID to check scoping
     */
    const can = (permission: Permission | string, scopeId?: number | string): boolean => {
        // 1. Super Admin always has all permissions
        if (checkIsSuperAdmin(user?.role, user?.username) || getPower(user?.role) >= 100) {
            return true;
        }

        // 2. Check if user has the specific permission string
        const hasPermission = userPermissions.includes(permission as Permission);
        if (!hasPermission) return false;

        // 3. Project Scoping
        // If a scopeId is provided, verify if the user is assigned to that project
        if (scopeId) {
            const assignedProjects = user?.assigned_projects || [];
            // Convert to string for safe comparison
            const isAssigned = assignedProjects.some((pId: any) => String(pId) === String(scopeId));
            if (!isAssigned) return false;
        }

        return true;
    };

    /**
     * Check if user is restricted to project scope
     * Returns true if user can ONLY see their assigned projects
     */
    const isProjectScoped = () => {
        const role = user?.role?.toLowerCase() || '';
        // Super Admins and high-power roles (100+) are NOT scoped
        // Super Admins and high-power roles (100+) are NOT scoped
        if (
            checkIsSuperAdmin(role, user?.username) ||
            getPower(user?.role) >= 100
        ) return false;

        return true; // most roles are scoped by default
    };

    /**
     * Legacy Super Admin Check
     */
    const isSuperAdmin = () => {
        return can(PERMISSIONS.SETTINGS_MANAGE) && getPower(user?.role) >= 100;
    };

    /**
     * Can I manage (create/edit/delete) a target user?
     */
    const canManageUser = (targetUser: any) => {
        if (isSuperAdmin()) return true;
        if (!can(PERMISSIONS.USERS_MANAGE)) return false;

        const myPower = getPower(user?.role);
        const targetPower = getPower(targetUser?.role);

        // I must have equal or higher power to manage
        return myPower >= targetPower;
    };

    /**
     * Get list of roles I can assign/manage
     */
    const getAssignableRoles = () => {
        const myPower = getPower(user?.role);
        return ROLES.filter(r => getPower(r.id) <= myPower);
    };

    return {
        user,
        loading,
        userPermissions,
        can,
        isSuperAdmin,
        isProjectScoped,
        canManageUser,
        getAssignableRoles,
        PERMISSIONS,
        ROLE_POWER,
        ROLES,
        power: getPower(user?.role)
    };
}
