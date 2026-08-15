import { Machine } from "@/types/reports"

export const getMaintenanceInfo = (m: Machine, maintenanceMap?: Map<string, number>) => {
    const defaultInterval = 500;
    const interval = m.maintenance_interval || maintenanceMap?.get(m.code) || defaultInterval;
    const lastMaint = m.odo_gio_thuc_hien_bd ?? m.last_maintenance_hours ?? 0;
    
    // Calculate next maintenance
    const nextMaint = m.odo_gio_bd_ke_tiep || 
                      m.next_maintenance_hours || 
                      (lastMaint > 0 ? (lastMaint + interval) : (Math.ceil((m.current_hours + 1) / interval) * interval));

    const displayRemaining = nextMaint > 0
        ? (nextMaint - m.current_hours)
        : ((m.gio_con_lai !== null && m.gio_con_lai !== undefined) ? m.gio_con_lai : null);

    const isOverdue = (displayRemaining !== null && displayRemaining <= 0);

    const isMaint = !isOverdue && (
        m.status === 'maintenance' ||
        m.status === 'broken' ||
        m.maintenance_status === 'ĐANG BẢO DƯỠNG' ||
        (displayRemaining !== null && displayRemaining > 0 && displayRemaining <= 50)
    );
    const isSafe = !isOverdue && !isMaint;

    return { interval, lastMaint, nextMaint, displayRemaining, isOverdue, isMaint, isSafe };
};
