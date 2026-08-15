import { NextResponse } from 'next/server';
import { runCtmsBulkSync } from '@/lib/ctms-worker';

export const maxDuration = 60;

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { customerCode, username, password } = body;

        if (!customerCode || !username || !password) {
            return NextResponse.json({ success: false, message: "Thiếu thông tin đăng nhập" }, { status: 400 });
        }

        // Chạy một bản ghi trống hoặc test để kiểm tra đăng nhập
        const dataObj = await runCtmsBulkSync(
            customerCode,
            username,
            password,
            [] // Không truyền xe nào để chỉ test login hoặc lấy overview
        );

        if (!dataObj.success) {
            return NextResponse.json({
                success: false,
                message: "Lỗi thực thi Robot CTMS",
                error: dataObj.error,
                logs: dataObj.logs
            }, { status: 500 });
        }

        return NextResponse.json({
            success: true,
            message: "Đồng bộ thành công",
            logs: dataObj.logs
        });

    } catch (error: any) {
        return NextResponse.json({
            success: false,
            message: "Lỗi server",
            error: error.message
        }, { status: 500 });
    }
}
