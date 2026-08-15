"use server"

import { supabaseServer } from "@/lib/supabaseServer";
import { logAudit } from "@/lib/auditLogger";
import { requireRole } from "./authActions";

export async function updateMachineHoursAction(
    machineId: string, 
    machineCode: string, 
    nextHours: number, 
    currentHours: number, 
    isMeterReset: boolean, 
    force: boolean, 
    isReducing: boolean, 
    projectName: string
) {
    const { data: docSnap, error: getError } = await supabaseServer
        .from('machines')
        .select('*')
        .eq('id', machineId)
        .single();
        
    if (getError || !docSnap) throw new Error("Machine not found");
    
    const mData = docSnap as any;
    const interval = mData.maintenance_interval || 500;
    
    // 2. Audit Hour Logs
    await supabaseServer.from('hour_logs').insert({
        machine_id: machineId,
        machine_code: machineCode,
        old_hours: currentHours,
        new_hours: nextHours,
        source: 'manual',
        note: isMeterReset ? '[XÁC NHẬN THAY ĐỔI] Thay đồng hồ / Sửa sai số liệu' : (force ? '[FORCE] Cập nhật thủ công' : 'Cập nhật thủ công ODO'),
        created_at: new Date().toISOString()
    });

    // 3. Recalculate Maintenance Status
    let nextMaint = mData.odo_gio_bd_ke_tiep;
    if (!nextMaint) {
        nextMaint = Math.ceil((nextHours + 1) / interval) * interval;
    }

    const remaining = nextMaint - nextHours;
    let maintStatus = 'HOẠT ĐỘNG';
    if (remaining <= 0) maintStatus = 'QUÁ HẠN';
    else if (remaining <= 50) maintStatus = 'SẮP ĐẾN HẠN';
    if (mData.status === 'maintenance') maintStatus = 'ĐANG BẢO DƯỠNG';

    // 1 & 3 Update machine
    const { data: updatedDoc, error: updateError } = await supabaseServer.from('machines').update({
        current_hours: nextHours,
        odo_gio_bd_ke_tiep: nextMaint,
        gio_con_lai: remaining,
        maintenance_status: maintStatus,
        updated_at: new Date().toISOString()
    }).eq('id', machineId).select().single();

    if (updateError) throw updateError;

    // 4. Notifications
    await supabaseServer.from('notifications').insert({
        project_name: projectName || 'N/A',
        title: `Cập nhật giờ máy: ${machineCode}`,
        message: isReducing 
            ? `Giờ máy đã được GIẢM từ ${currentHours}h xuống ${nextHours}h. Đang tính lại bảo dưỡng.`
            : `Giờ máy đã được cập nhật lên ${nextHours}h.`,
        type: isReducing ? 'warning' : 'info',
        created_at: new Date().toISOString()
    });

    return updatedDoc;
}

export async function addMaintenanceLogAction(
    machineId: string,
    machineCode: string,
    projectName: string,
    newLog: any,
    currentHours: number
) {
    const { data: docSnap, error: getError } = await supabaseServer
        .from('machines')
        .select('*')
        .eq('id', machineId)
        .single();
        
    if (getError || !docSnap) throw new Error("Machine not found");
    const mData = docSnap as any;

    const logHours = parseFloat(newLog.hours) || 0;

    const historyData = {
        machine_id: machineId,
        machine_code: machineCode,
        date: newLog.date,
        task_name: newLog.description,
        maintenance_level: newLog.type,
        hours_at_maintenance: logHours,
        notes: newLog.notes,
        cost: parseFloat(newLog.cost) || 0,
        created_at: new Date().toISOString()
    };

    const { data: createdHistoryItem, error: histError } = await supabaseServer
        .from('maintenance_history')
        .insert(historyData)
        .select()
        .single();
        
    if (histError) throw histError;

    const updates: any = {};
    const hoursAdded = logHours > currentHours ? logHours - currentHours : 0;

    if (hoursAdded > 0) {
        await supabaseServer.from('hour_logs').insert({
            machine_id: machineId,
            machine_code: machineCode,
            old_hours: currentHours,
            new_hours: logHours,
            source: 'maintenance',
            note: `Tạo từ nhật ký ${newLog.type}`,
            created_at: new Date().toISOString()
        });

        // Simulate submit_vehicle_log RPC (daily_logs entry)
        const dailyLogId = `${machineId}_${newLog.date}`;
        const { data: existDailyReq } = await supabaseServer.from('daily_logs').select('*').eq('id', dailyLogId).single();
        
        if (existDailyReq) {
            const eData = existDailyReq as any;
            await supabaseServer.from('daily_logs').update({
                khai_bao_ca_ngay: (eData.khai_bao_ca_ngay || 0) + hoursAdded,
                updated_at: new Date().toISOString()
            }).eq('id', dailyLogId);
        } else {
            // Note: If using UUID for ID, we might need to omit 'id' and let Supabase generate it
            // if 'id' is a strict UUID column and 'dailyLogId' is not a UUID.
            // Let's omit 'id' and let it auto-generate, adding a unique combo or relying on the date/machine_id.
            await supabaseServer.from('daily_logs').insert({
                machine_id: machineId,
                machine_code: machineCode,
                date: newLog.date,
                shift: 'Cả ngày',
                khai_bao_ca_ngay: hoursAdded,
                project_name: projectName,
                author_email: "System",
                created_at: new Date().toISOString()
            });
        }
    }

    if (logHours > currentHours) {
        updates.current_hours = logHours;
    }

    const interval = mData.maintenance_interval || 500;
    let nextMaint = mData.odo_gio_bd_ke_tiep || mData.next_maintenance_hours || 0;
    if (nextMaint === 0) {
        nextMaint = Math.ceil(((logHours > currentHours ? logHours : currentHours) + 1) / interval) * interval;
    }

    if (newLog.type === 'Bảo dưỡng định kỳ') {
        updates.last_maintenance_date = newLog.date;
        updates.odo_gio_thuc_hien_bd = logHours;
        updates.last_maintenance_hours = logHours;

        nextMaint = logHours + interval;
        updates.odo_gio_bd_ke_tiep = nextMaint;
        updates.next_maintenance_hours = nextMaint;
        updates.maintenance_status = 'HOẠT ĐỘNG';
        updates.status = 'active';

        const newCurrentHours = (logHours > currentHours) ? logHours : currentHours;
        updates.gio_con_lai = nextMaint - newCurrentHours;
    } else {
        const newCurrentHours = (logHours > currentHours) ? logHours : currentHours;
        const remaining = nextMaint - newCurrentHours;
        updates.gio_con_lai = remaining;

        if (remaining <= 0) updates.maintenance_status = 'QUÁ HẠN';
        else if (remaining <= 50) updates.maintenance_status = 'SẮP ĐẾN HẠN';
        else updates.maintenance_status = 'HOẠT ĐỘNG';

        updates.odo_gio_bd_ke_tiep = nextMaint;
        updates.next_maintenance_hours = nextMaint;
    }

    if (Object.keys(updates).length > 0) {
        updates.updated_at = new Date().toISOString();
        await supabaseServer.from('machines').update(updates).eq('id', machineId);
    }

    return createdHistoryItem;
}

/**
 * Xoá hồ sơ xe
 */
export async function deleteVehicleAction(vehicleId: string) {
    try {
        const session = await requireRole(['super_admin']); // Guard
        
        const { data: oldData } = await supabaseServer.from("machines").select("code").eq("id", vehicleId).single();

        const { error } = await supabaseServer.from("machines").delete().eq("id", vehicleId);
        if (error) throw error;

        // Ghi Log Audit
        if (session.username && session.role) {
            await logAudit({
                action: 'DELETE_VEHICLE',
                resource_id: vehicleId,
                resource_type: 'machines',
                actor_username: session.username,
                actor_role: session.role,
                details: { machine_code: oldData?.code }
            });
        }

        return { success: true };
    } catch (error) {
        throw error;
    }
}

import { AddVehicleSchema } from "@/lib/validations/zodSchemas";

/**
 * Thêm hồ sơ xe (Sử dụng Zod Validation)
 */
export async function addVehicleAction(formData: any) {
    try {
        const session = await requireRole(['super_admin', 'admin', 'admin_tong', 'phong_vt']);

        // 1. Validate payload với Zod
        const parsed = AddVehicleSchema.safeParse(formData);
        if (!parsed.success) {
            console.error("[Zod Validation Error]", parsed.error.flatten());
            return { 
                success: false, 
                error: "Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.", 
                validationErrors: parsed.error.flatten().fieldErrors 
            };
        }

        const validData = parsed.data;

        // 2. Check for existing code
        const { data: existing } = await supabaseServer
            .from('machines')
            .select('id')
            .eq('code', validData.code)
            .single()

        if (existing) {
            return { success: false, error: "Mã thiết bị này đã tồn tại!" };
        }

        // 3. Thực hiện insert
        const { data: inserted, error } = await supabaseServer
            .from('machines')
            .insert([{
                code: validData.code,
                category: validData.category || null,
                project_name: validData.project_name || null,
                department: validData.description || null,
                department_id: validData.department_id || null,
                description: validData.description || null,
                model: validData.model || null,
                current_hours: validData.current_hours,
                maintenance_interval: validData.maintenance_interval,
                status: validData.status,
                serial_number: validData.serial_number || null,
                chassis_number: validData.chassis_number || null,
                engine_number: validData.engine_number || null,
                type: validData.type || null,
                supplier: validData.supplier || null,
                manufacturer: validData.manufacturer || null,
                owner: validData.owner || null,
                odo_gio_bd_ke_tiep: validData.current_hours + validData.maintenance_interval,
                gio_con_lai: validData.maintenance_interval
            }])
            .select()
            .single();

        if (error) throw error;

        // 4. Gửi thông báo
        await supabaseServer.from('notifications').insert({
            title: `Thiết bị mới: ${validData.code}`,
            message: `Đã thêm mới thiết bị ${validData.model || ''} vào dự án ${validData.project_name || 'Hệ thống'}`,
            type: 'success',
            project_name: validData.project_name === 'unassigned' ? null : validData.project_name,
            is_read: false
        });

        // 5. Ghi Log Audit
        if (session.username && session.role) {
            await logAudit({
                action: 'CREATE_VEHICLE',
                resource_id: inserted.id,
                resource_type: 'machines',
                actor_username: session.username,
                actor_role: session.role,
                details: { machine_code: validData.code, project_name: validData.project_name }
            });
        }

        return { success: true, data: inserted };

    } catch (error: any) {
        console.error("Action error adding vehicle:", error);
        return { success: false, error: error.message };
    }
}
