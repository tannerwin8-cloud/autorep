import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { runCtmsBulkSync } from '@/lib/ctms-worker';

export const maxDuration = 60;

// Khởi tạo Supabase Admin
const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { customerCode, username, password, vehicleCode, startDate, endDate } = body;

        if (!customerCode || !username || !password || !vehicleCode) {
            return NextResponse.json({ success: false, message: "Thiếu thông tin bắt buộc" }, { status: 400 });
        }

        // 1. Lấy thông tin xe và nhật trình từ Local DB (Vincons) đồng thời
        const [machineRes, logsRes] = await Promise.all([
            supabaseAdmin.from('machines').select('id, code').eq('code', vehicleCode).single(),
            startDate && endDate
                ? supabaseAdmin.from('daily_logs')
                    .select('*')
                    .filter('date', 'gte', startDate)
                    .filter('date', 'lte', endDate)
                    .order('date', { ascending: false })
                : supabaseAdmin.from('daily_logs').select('*').limit(0) // Empty if no dates
        ]);

        const machine = machineRes.data;
        let vinconsLogs = logsRes.data || [];

        // Nếu có machine id nhưng chưa filter theo nó (phòng trường hợp filter trên không có machine_id)
        if (machine && vinconsLogs.length > 0) {
            vinconsLogs = vinconsLogs.filter(l => l.machine_id === machine.id);
        }

        // 2. Chạy Robot CTMS (Sử dụng chung worker bulk-sync nhưng chỉ truyền 1 xe)
        const dataObj = await runCtmsBulkSync(
            customerCode,
            username,
            password,
            [vehicleCode],
            startDate,
            endDate
        );

        if (!dataObj.success) {
            return NextResponse.json({
                success: false,
                message: "Lỗi thực thi Robot CTMS",
                error: dataObj.error,
                logs: dataObj.logs
            }, { status: 500 });
        }

        // Lấy dữ liệu của đúng xe đó
        const ctmsSpecificData = dataObj.results?.[vehicleCode]?.data || [];

        return NextResponse.json({
            success: true,
            ctms: {
                total: ctmsSpecificData.length,
                data: ctmsSpecificData
            },
            vincons: {
                total: vinconsLogs.length,
                data: vinconsLogs
            },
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
