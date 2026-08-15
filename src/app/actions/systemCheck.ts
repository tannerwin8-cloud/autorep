'use server';

import { cookies } from 'next/headers';
import { supabaseServer } from '@/lib/supabaseServer';

async function checkAdminAccess() {
  const cookieStore = await cookies();
  const username = cookieStore.get('vincons_username')?.value;
  if (!username) return false;

  const { data: profile } = await supabaseServer
    .from('users')
    .select('role')
    .eq('username', username)
    .single();

  const allowedRoles = ['super_admin', 'admin_tong', 'Admin Tổng', 'superadmin'];
  return profile && allowedRoles.includes(profile.role);
}

export async function getTablesMetadata() {
  if (!(await checkAdminAccess())) {
    return { success: false, error: 'Unauthorized: Admin access required' };
  }

  try {
    const { data: tables, error } = await supabaseServer
      .from('pg_tables')
      .select('tablename')
      .eq('schemaname', 'public');

    if (error) {
      // If direct table selection fails, try raw SQL
      const { data: rawTables, error: rawError } = await supabaseServer.rpc('get_tables_list');
      if (rawError) {
        // Fallback: check specific tables existence
        const importantTables = ['inventory_purchase_requests', 'report_signers', 'machines', 'vehicles'];
        const results = await Promise.all(
          importantTables.map(async (table) => {
            const { error: checkError } = await supabaseServer.from(table).select('count').limit(1);
            return { tablename: table, exists: !checkError };
          })
        );
        return { success: true, tables: results.filter(t => t.exists).map(t => ({ tablename: t.tablename })) };
      }
      return { success: true, tables: rawTables };
    }
    return { success: true, tables };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getTableConstraints(tableName: string) {
  if (!(await checkAdminAccess())) {
    return { success: false, error: 'Unauthorized' };
  }

  try {
    // We can't use .from('information_schema.table_constraints') directly with PostgREST easily sometimes
    // But we can use an RPC if defined, or a more direct query if the user has access.
    // For a general "Health Check", let's try a clever query.
    
    // NOTE: This might require an RPC to be truly reliable for system-level info
    const { data, error } = await supabaseServer.rpc('get_table_constraints', { t_name: tableName });
    
    if (error) {
       // Manual check for 'report_signers' if RPC doesn't exist
       // We'll try to get it via another way if possible or just return the error.
       return { success: false, error: error.message, hint: "RPC 'get_table_constraints' not found." };
    }
    
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function checkRLSStatus(tableName: string) {
    if (!(await checkAdminAccess())) {
        return { success: false, error: 'Unauthorized' };
    }

    try {
        // Checking if RLS is enabled via SQL
        const { data, error } = await supabaseServer.rpc('check_rls_enabled', { t_name: tableName });
        if (error) return { success: false, error: error.message };
        return { success: true, is_enabled: data };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}
