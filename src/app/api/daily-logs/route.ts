import { supabaseServer } from '@/lib/supabaseServer';
import { NextResponse } from 'next/server';
import { validateEngineHours } from '@/lib/utils/validation';

export async function POST(request: Request) {
    try {
        const supabase = supabaseServer;
        const body = await request.json();

        const { machine_id, hours_added: rawHours, odo_km, note, date } = body;
        const hours_added = Number(rawHours) || 0;

        // 1. Fetch current machine data
        const { data: machine, error: mError } = await supabase
            .from('machines')
            .select('code, project_name, current_hours, ctms_sync_enabled')
            .eq('id', machine_id)
            .single();

        if (mError || !machine) throw new Error('Không tìm thấy thông tin máy');

        // 2. Validate engine hours
        const newTotalHours = (machine.current_hours || 0) + hours_added;
        const validation = validateEngineHours(
            machine.current_hours,
            newTotalHours,
            false, // manual update via daily_logs
            body.force_update === true
        );

        if (!validation.success) {
            return NextResponse.json({ 
                success: false, 
                message: validation.message,
                type: 'error'
            }, { status: 400 });
        }

        if (validation.warning && !body.force_update) {
            return NextResponse.json({ 
                success: false, 
                message: validation.message,
                warning: true,
                type: 'warning'
            });
        }

        const targetDate = date || new Date().toISOString().split('T')[0];
        const finalNote = validation.warning ? `[FORCED] ${note}` : note;

        // 3. Check for existing log to support Upsert
        const { data: existingLog } = await supabase
            .from('daily_logs')
            .select('id, hours_added, note')
            .eq('machine_id', machine_id)
            .eq('date', targetDate)
            .maybeSingle();

        let log;
        if (existingLog) {
            // Update existing log
            const { data: updatedLog, error: logError } = await supabase
                .from('daily_logs')
                .update({
                    hours_added: Number(existingLog.hours_added) + hours_added,
                    odo_km: odo_km || undefined,
                    note: existingLog.note ? `${existingLog.note}\n${finalNote}` : finalNote
                })
                .eq('id', existingLog.id)
                .select()
                .single();

            if (logError) throw logError;
            log = updatedLog;
        } else {
            // Insert new log
            const { data: insertedLog, error: logError } = await supabase
                .from('daily_logs')
                .insert([{
                    machine_id,
                    machine_code: machine.code,
                    hours_added,
                    odo_km: odo_km || undefined,
                    note: finalNote,
                    date: targetDate
                }])
                .select()
                .single();

            if (logError) throw logError;
            log = insertedLog;
        }

        // 4. Update machine hours, km and record change history
        if (hours_added !== 0) {
            // Update machine current hours and current km (if valid)
            const machineUpdatePayload: any = {
                current_hours: newTotalHours,
                updated_at: new Date().toISOString()
            };
            if (odo_km && Number(odo_km) > 0) {
                machineUpdatePayload.current_km = Number(odo_km);
            }

            const { error: updateError } = await supabase
                .from('machines')
                .update(machineUpdatePayload)
                .eq('id', machine_id);

            if (updateError) throw updateError;

            // 5. Create audit record in hour_logs
            await supabase.from('hour_logs').insert({
                machine_id,
                old_hours: machine.current_hours,
                new_hours: newTotalHours,
                source: 'manual',
                note: note || 'Cập nhật thủ công từ nhật trình'
            });
        }

        // 6. Insert notification for system mirror and Firebase sync
        await supabase.from('notifications').insert([{
            project_name: machine.project_name || "Vincons",
            title: `Cập nhật nhật trình: ${machine.code || 'Thiết bị'}`,
            message: `Đã cập nhật: +${hours_added}h (Tổng: ${newTotalHours}h).`,
            type: 'success',
            created_at: new Date().toISOString()
        }]);

        return NextResponse.json({ success: true, data: log });
    } catch (error: any) {
        console.error('Daily Log API Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function GET(request: Request) {
    try {
        const supabase = supabaseServer;
        const { searchParams } = new URL(request.url);
        const machineId = searchParams.get('machineId');

        let query = supabase
            .from('daily_logs')
            .select(`
                *,
                machines (code, name)
            `)
            .order('created_at', { ascending: false });

        if (machineId) {
            query = query.eq('machine_id', machineId);
        }

        const { data, error } = await query;
        if (error) throw error;

        return NextResponse.json({ data });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
