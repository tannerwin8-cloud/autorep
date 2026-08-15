import prisma from '@/lib/prisma';
import { headers } from 'next/headers';

export async function logAudit({
    action,
    resource_id,
    resource_type,
    actor_username,
    actor_role,
    details
}: {
    action: string;
    resource_id?: string;
    resource_type?: string;
    actor_username: string;
    actor_role: string;
    details?: any;
}) {
    try {
        const headersList = await headers();
        // Lấy IP address nếu có (CF-Connecting-IP, X-Forwarded-For, hoặc x-real-ip)
        const ipAddress = 
            headersList.get('cf-connecting-ip') || 
            headersList.get('x-forwarded-for') || 
            headersList.get('x-real-ip') || 
            'unknown';

        await prisma.audit_logs.create({
            data: {
                action,
                resource_id,
                resource_type,
                actor_username,
                actor_role,
                details: details || null,
                ip_address: ipAddress
            }
        });
        console.log(`[Audit Log] ${action} by ${actor_username} (${actor_role})`);
    } catch (error) {
        // Chúng ta không throw error ra ngoài để tránh làm hỏng luồng chính của ứng dụng
        console.error('[Audit Log Error] Failed to write audit log:', error);
    }
}
