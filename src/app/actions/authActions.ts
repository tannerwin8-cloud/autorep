'use server';

import { cookies } from 'next/headers';

export async function getCurrentSession() {
    const cookieStore = cookies();
    const username = cookieStore.get('vincons_username')?.value || null;
    const role = cookieStore.get('vincons_role')?.value || null;
    
    return {
        username,
        role
    };
}

export async function requireRole(allowedRoles: string[]) {
    const session = await getCurrentSession();
    if (!session.role || !allowedRoles.includes(session.role)) {
        throw new Error('Forbidden: Bạn không có quyền thực hiện hành động này.');
    }
    return session;
}
