import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST() {
    try {
        const response = NextResponse.json({ success: true, message: 'Logged out successfully' });

        // Clear auth cookies by setting maxAge to 0
        response.cookies.set('firebaseAuth', '', {
            path: '/',
            maxAge: 0,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
        });

        response.cookies.set('vincons_username', '', {
            path: '/',
            maxAge: 0,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
        });

        response.cookies.set('vincons_role', '', {
            path: '/',
            maxAge: 0,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
        });

        return response;
    } catch (error: any) {
        console.error('Logout API Error:', error);
        return NextResponse.json({ error: 'Lỗi hệ thống khi đăng xuất' }, { status: 500 });
    }
}
