import { corsHeaders, getAuthContext, authorize, ROLES } from '../_shared/auth.ts'

/**
 * EXAMPLE SERVER-SIDE SECURE API (Supabase Edge Function)
 * Used for sensitive operations that need strict RBAC/Scoping checks
 */

Deno.serve(async (req: Request) => {
  // 1. Handle CORS Preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    const ctx = await getAuthContext(authHeader)

    if (!ctx) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Vui lòng đăng nhập.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      })
    }

    const { action, payload, projectId } = await req.json()

    // --- RBAC LOGIC: PERMISSION & PROJECT SCOPE ---
    // Example: Action 'edit-machine' needs permission 'machine:edit' & project context
    if (action === 'edit-machine') {
      const auth = await authorize(ctx, 'machine:edit', projectId)
      if (!auth.allowed) {
        return new Response(JSON.stringify({ error: auth.error }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 403,
        })
      }
      
      // LOGIC: OK! Perform privileged db operation via Supabase Service Role
      return new Response(JSON.stringify({ 
        success: true, 
        message: `Đã cập nhật thiết bị thành công bởi ${ctx.username} (Role: ${ctx.role})` 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    // --- SENSITIVE LOGIC: PROTECT SUPER ADMIN ---
    if (action === 'edit-user') {
      const auth = await authorize(ctx, 'users:manage')
      if (!auth.allowed) {
        return new Response(JSON.stringify({ error: auth.error }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 403,
        })
      }

      // Special rule for Admin: Can't modify Super Admin
      if (ctx.role === ROLES.SYSTEM_ADMIN && payload.targetRole === ROLES.SUPER_ADMIN) {
        return new Response(JSON.stringify({ error: 'Denied: Admin hệ thống không thể thao tác trên Admin Tổng.' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 403,
        })
      }

      return new Response(JSON.stringify({ success: true, message: 'User updated' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    return new Response(JSON.stringify({ error: 'Action not found' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 404,
    })

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})
