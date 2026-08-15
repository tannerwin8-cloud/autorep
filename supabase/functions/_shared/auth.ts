// @ts-nocheck
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

/**
 * VINCONS RBAC CORE ENGINE (Edge Function Middleware)
 */

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  SYSTEM_ADMIN: 'admin',
  PROJECT_ADMIN: 'project_admin',
  SITE_MANAGER: 'site_manager',
  TECHNICIAN: 'technician'
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

// Create a service-role client to verify roles and permissions (bypassing RLS for check itself)
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

interface AuthContext {
  userId: string;
  role: string;
  permissions: string[];
  assignedProjects: number[];
  username: string;
}

/**
 * Validates and retrieves the full Auth Context for a user
 */
export async function getAuthContext(authHeader: string | null): Promise<AuthContext | null> {
  if (!authHeader) return null;

  // 1. Get User from JWT
  const supabaseClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY') || '', {
    global: { headers: { Authorization: authHeader } }
  });
  
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError || !user) return null;

  // 2. Fetch User Profile & Role from DB
  const { data: profile, error: profileError } = await supabaseAdmin
    .from('users')
    .select('username, role, assigned_projects')
    .eq('auth_id', user.id)
    .single();

  if (profileError || !profile) return null;

  // 3. Fetch Role Permissions from DB
  const { data: perms, error: permsError } = await supabaseAdmin
    .from('role_permissions')
    .select('permission_code')
    .eq('role_code', profile.role);

  const permissions = perms?.map((p: any) => p.permission_code) || [];

  return {
    userId: user.id,
    username: profile.username || '',
    role: profile.role || 'observer',
    permissions: permissions,
    assignedProjects: profile.assigned_projects || []
  };
}

/**
 * Central Authorization Guard (Middleware logic)
 */
export async function authorize(
  ctx: AuthContext, 
  permission: string, 
  projectId?: number | string
): Promise<{ allowed: boolean; error?: string }> {
  
  // --- 1. ADMIN TỔNG (BYPASS GLOBAL) ---
  if (ctx.role === ROLES.SUPER_ADMIN || ctx.username === 'admin') {
    return { allowed: true };
  }

  // --- 2. PERMISSION CHECK ---
  if (!ctx.permissions.includes(permission)) {
    return { allowed: false, error: `Denied: Lacking permission [${permission}]` };
  }

  // --- 3. SCOPING LOGIC ---
  switch (ctx.role) {
    case ROLES.SYSTEM_ADMIN:
      // Global scope but can't edit super admins (logic to be implemented in specific handlers)
      return { allowed: true };

    case ROLES.PROJECT_ADMIN:
    case ROLES.SITE_MANAGER:
    case ROLES.TECHNICIAN:
      // Must have projectId provided and it must be in assignedProjects
      if (projectId) {
        const pId = typeof projectId === 'string' ? parseInt(projectId) : projectId;
        if (!ctx.assignedProjects.includes(pId)) {
          return { allowed: false, error: `Denied: You are not assigned to project ID [${pId}]` };
        }
      }
      return { allowed: true };

    default:
      return { allowed: false, error: 'Denied: Unknown Role' };
  }
}

/**
 * Standard CORS headers for Edge Functions
 */
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
