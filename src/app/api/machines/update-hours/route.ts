
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { validateEngineHours } from '@/lib/utils/validation';

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
    try {
        const { machineId, machineCode, hours: inputHours, hoursToAdd, note, date } = await req.json();

        if (!machineId) {
            return NextResponse.json({ error: 'Thiếu thông tin máy' }, { status: 400 });
        }

        // 1. Kiểm tra thông tin máy hiện tại
        const { data: machine, error: mError } = await supabase
            .from('machines')
            .select('project_name, current_hours, ctms_sync_enabled')
            .eq('id', machineId)
            .single();

        if (mError || !machine) {
            return NextResponse.json({ error: 'Không tìm thấy thiết bị' }, { status: 404 });
        }

        const current_hours = Number(machine.current_hours) || 0;

        // Tính toán số giờ mới và chênh lệch:
        // - Nếu truyền `hours` (giá trị tuyệt đối): dùng trực tiếp làm ODO mới
        // - Nếu truyền `hoursToAdd` (giá trị tăng thêm): cộng vào số giờ hiện tại
        let newTotalHours: number;
        let diff: number;

        if (inputHours !== undefined && inputHours !== null && inputHours !== '') {
            // Chế độ absolute: inputHours là ODO mới
            newTotalHours = Number(inputHours);
            diff = newTotalHours - current_hours;
        } else if (hoursToAdd !== undefined && hoursToAdd !== null && hoursToAdd !== '') {
            // Chế độ incremental: hoursToAdd là số giờ TĂNG THÊM (từ CTMS)
            diff = Number(hoursToAdd);
            newTotalHours = current_hours + diff;
        } else {
            return NextResponse.json({ error: 'Thiếu số giờ cập nhật (hours hoặc hoursToAdd)' }, { status: 400 });
        }

        if (isNaN(newTotalHours) || isNaN(diff)) {
            return NextResponse.json({ error: 'Số giờ không hợp lệ' }, { status: 400 });
        }

        // 2. Validate Engine Hours (FMS Rule)
        const validation = validateEngineHours(
            current_hours,
            newTotalHours,
            true, // isFromGPS
            true  // Always accept for GPS/System sync
        );

        if (!validation.success) {
            return NextResponse.json({ success: false, message: validation.message }, { status: 400 });
        }

        const targetDate = date || new Date().toISOString().split('T')[0];
        const finalNote = note || `Đồng bộ giờ từ CTMS (Tổng: ${newTotalHours}h, chênh lệch: +${diff}h)`;

        // 3. Sử dụng daily_logs (Ghi nhận phần chênh lệch cho báo cáo hằng ngày)
        if (diff !== 0) {
            const { data: existingLog } = await supabase
                .from('daily_logs')
                .select('id, hours_added, note')
                .eq('machine_id', machineId)
                .eq('date', targetDate)
                .maybeSingle();

            if (existingLog) {
                // Check for duplicate CTMS sync
                const isCtmsSync = note && note.includes('Đồng bộ từ CTMS');
                const alreadyHasCtms = existingLog.note && existingLog.note.includes('Đồng bộ từ CTMS');

                if (isCtmsSync && alreadyHasCtms) {
                    return NextResponse.json({
                        success: false,
                        message: 'Xe này đã được đồng bộ từ CTMS trong ngày này rồi.'
                    });
                }

                // Cập nhật log hiện có
                const { error: updateLogError } = await supabase
                    .from('daily_logs')
                    .update({
                        hours_added: Number(existingLog.hours_added) + diff,
                        note: existingLog.note ? `${existingLog.note}\n${finalNote}` : finalNote
                    })
                    .eq('id', existingLog.id);

                if (updateLogError) throw updateLogError;
            } else {
                // Tạo log mới
                const { error: insertLogError } = await supabase
                    .from('daily_logs')
                    .insert({
                        machine_id: machineId,
                        machine_code: machineCode,
                        date: targetDate,
                        hours_added: diff,
                        note: finalNote,
                    });

                if (insertLogError) throw insertLogError;
            }
        }

        // 4. Update machines.current_hours AND last_gps_update
        const { error: updateMachineError } = await supabase
            .from('machines')
            .update({
                current_hours: newTotalHours,
                last_gps_update: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', machineId);

        if (updateMachineError) throw updateMachineError;

        // 5. Trigger Recalculate Maintenance Status (RPC)
        await supabase.rpc('recalculate_maintenance_status', { p_machine_id: machineId });

        // 6. Tạo audit record trong hour_logs
        await supabase.from('hour_logs').insert({
            machine_id: machineId,
            machine_code: machineCode,
            old_hours: current_hours,
            new_hours: newTotalHours,
            source: 'ctms',
            reference_id: `GPS-SYNC-${targetDate}`,
            note: finalNote
        });

        await supabase.from('notifications').insert({
            project_name: machine?.project_name || 'N/A',
            title: `Đồng bộ GPS: ${machineCode}`,
            message: `Hệ thống GPS đã cập nhật giờ máy thành ${newTotalHours}h. Chênh lệch: +${diff}h.`,
            type: 'info'
        });

        return NextResponse.json({
            success: true,
            message: 'Đã cập nhật nhật trình và giờ máy thành công',
            old_hours: current_hours,
            new_hours: newTotalHours,
            diff
        });

    } catch (error: any) {
        console.error('Update Hours Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
