import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export const dynamic = 'force-dynamic';

// --- Rate Limiting Storage (In-memory) ---
// Note: In production Serverless (like Vercel), a Redis KV is recommended.
// This Map works perfectly for single-instance or long-lived server deployments.
const rateLimitMap = new Map<string, { count: number, startTime: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(req: NextRequest) {
    try {
        const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
        
        // --- Rate Limiting Logic ---
        const now = Date.now();
        const record = rateLimitMap.get(ip);
        
        if (record) {
            if (now - record.startTime < WINDOW_MS) {
                record.count += 1;
                if (record.count > MAX_ATTEMPTS) {
                    console.warn(`[SECURITY] Blocked Brute Force attempt from IP: ${ip}`);
                    return NextResponse.json(
                        { error: 'Bạn đã đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút để bảo đảm an toàn.' }, 
                        { status: 429 } // 429 Too Many Requests
                    );
                }
            } else {
                // Reset window after 15 mins
                rateLimitMap.set(ip, { count: 1, startTime: now });
            }
        } else {
            rateLimitMap.set(ip, { count: 1, startTime: now });
        }
        // ---------------------------

        const { username, password } = await req.json();

        // 1. Tìm user trong Supabase
        const { data: sbUser, error } = await supabaseServer
            .from('users')
            .select('*')
            .eq('username', username)
            .single();

        if (error || !sbUser) {
            return NextResponse.json({ error: 'Người dùng không tồn tại hoặc lỗi kết nối' }, { status: 401 });
        }

        const userData = {
            id: sbUser.id.toString(),
            username: sbUser.username,
            name: sbUser.name,
            role: sbUser.role,
            department: sbUser.department
        };

        // 3. Trả về thông tin user
        const response = NextResponse.json({ success: true, user: userData });

        // --- Reset Rate Limiter on Success ---
        rateLimitMap.delete(ip);
        // -------------------------------------

        // Set cookie để middleware nhận diện
        response.cookies.set('firebaseAuth', 'true', {
            path: '/',
            maxAge: 60 * 60 * 24 * 30, // 30 days
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
        });

        // Set additional cookies for Server Component auth scoping
        response.cookies.set('vincons_username', userData.username, {
            path: '/',
            maxAge: 60 * 60 * 24 * 30,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
        });

        response.cookies.set('vincons_role', userData.role, {
            path: '/',
            maxAge: 60 * 60 * 24 * 30,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
        });

        return response;

    } catch (error: any) {
        console.error('Login API Error:', error);
        return NextResponse.json({ error: 'Lỗi hệ thống: ' + error.message, stack: error.stack }, { status: 500 });
    }
}
