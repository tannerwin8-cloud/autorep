import { NextResponse } from 'next/server';
import { runCtmsBulkSync } from '@/lib/ctms-worker';

// Tăng timeout lên 60s (giới hạn của Vercel Pro)
export const maxDuration = 60;

export async function POST(req: Request) {
    try {
        console.log('🔵 API /ctms/bulk-history called');

        const body = await req.json();
        const { customerCode, username, password, vehicleCodes, startDate, endDate } = body;

        console.log('📦 Request params:', {
            customerCode,
            username: username ? '***' : undefined,
            password: password ? '***' : undefined,
            vehicleCount: vehicleCodes?.length,
            startDate,
            endDate
        });

        if (!customerCode || !username || !password || !vehicleCodes || !Array.isArray(vehicleCodes)) {
            console.error('❌ Missing required params');
            return NextResponse.json({
                success: false,
                message: "Thiếu thông tin bắt buộc hoặc vehicleCodes không phải mảng"
            }, { status: 400 });
        }

        console.log('🤖 Calling runCtmsBulkSync...');

        // Gọi trực tiếp worker thay vì spawn process
        const dataObj = await runCtmsBulkSync(
            customerCode,
            username,
            password,
            vehicleCodes,
            startDate,
            endDate
        );

        console.log('✅ Worker completed:', {
            success: dataObj.success,
            resultsCount: dataObj.results ? Object.keys(dataObj.results).length : 0
        });

        if (!dataObj.success) {
            console.error('❌ Worker failed:', dataObj.error);
            return NextResponse.json({
                success: false,
                message: "Lỗi thực thi Robot CTMS",
                error: dataObj.error,
                logs: dataObj.logs
            }, { status: 500 });
        }

        // Chuyển đổi dữ liệu cho Frontend
        const results = Object.entries(dataObj.results || {})
            .filter(([key]) => !key.startsWith('_'))
            .map(([vehicleCode, data]: [string, any]) => ({
                vehicleCode,
                ...data
            }));

        console.log('📊 Returning results:', results.length);

        return NextResponse.json({
            success: true,
            results,
            total: results.length,
            logs: dataObj.logs
        });

    } catch (error: any) {
        console.error("❌ API Error:", error);
        console.error("❌ Error message:", error.message);
        console.error("❌ Error stack:", error.stack);

        return NextResponse.json({
            success: false,
            message: "Lỗi server",
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        }, { status: 500 });
    }
}
