import { Metadata } from "next"
import { createClient } from "@/utils/supabase/server"
import { format, isValid } from "date-fns"
// Import Client Component
import { MaintenancePageContent } from "../../components/maintenance/MaintenancePageContent"

export const metadata: Metadata = {
    title: "Lịch sử bảo dưỡng",
    description: "Theo dõi và lên lịch bảo dưỡng phương tiện",
}

export const dynamic = 'force-dynamic';

export default async function MaintenancePage() {
    const supabase = await createClient()
    
    // Calculate date 6 months ago (pure calculation)
    const now = new Date();
    const sixMonthsAgo = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000).toISOString()
    
    const [repairRes, maintRes] = await Promise.all([
        supabase
            .from('repair_tickets')
            .select(`
                *,
                operator_name,
                repair_team,
                machines (code),
                repair_ticket_items (request_content, technical_solution),
                material_tickets (
                    *,
                    material_ticket_items (*)
                )
            `)
            .gte('entry_time', sixMonthsAgo)
            .order('entry_time', { ascending: false })
            .limit(1000),
        supabase
            .from('maintenance_history')
            .select('*')
            .order('date', { ascending: false })
            .limit(500)
    ]);

    // Log query errors if any
    if (repairRes.error) {
        console.error("[MaintenancePage] Error fetching repair_tickets:", repairRes.error);
    }
    if (maintRes.error) {
        console.error("[MaintenancePage] Error fetching maintenance_history:", maintRes.error);
    }

    // 1. Process Repairs
    const repairLogs = (repairRes.data || []).map((t: any) => {
        const issues = t.repair_ticket_items?.map((i: any) => i.request_content).join('; ') || t.description || 'Sửa chữa';
        const solutions = t.repair_ticket_items?.map((i: any) => i.technical_solution).filter(Boolean).join('; ');
        const mTickets = Array.isArray(t.material_tickets) ? t.material_tickets : (t.material_tickets ? [t.material_tickets] : []);
        const rawMaterials = mTickets.flatMap((mt: any) => {
            const items = Array.isArray(mt.material_ticket_items) ? mt.material_ticket_items : (mt.material_ticket_items ? [mt.material_ticket_items] : []);
            return items.map((mti: any) => ({
                code: mti.material_code || mti.code || '-',
                name: mti.material_name || mti.name || 'Vật tư',
                qty: mti.quantity_requested || mti.quantity_issued || mti.qty || 0,
                unit: mti.unit || 'Cái'
            }));
        }).filter(Boolean);

        return {
            id: t.id,
            date: t.entry_time || t.created_at,
            machine_code: t.machines?.code || t.machine_code || 'N/A',
            task_name: issues,
            notes: t.description ? `${t.description}${solutions ? `\nGP: ${solutions}` : ''}` : (solutions || ''),
            performer: t.operator_name || t.repair_team || 'N/A',
            repair_team: t.repair_team,
            materials: rawMaterials,
            hours_at_maintenance: t.odo_hours,
            km_at_maintenance: t.odo_km,
            type: t.type === 'maintenance' ? 'maintenance' : 'repair'
        }
    });

    // 2. Process Maintenance
    const rawMaintenance = [
        ...(maintRes.data || []).map(m => ({ ...m, type: 'maintenance' }))
    ];

    const repairMap = new Map();
    repairLogs.forEach(r => {
        repairMap.set(r.id, r);
        if (r.id.length > 8) repairMap.set(r.id.slice(0, 8), r);
    });

    const processedMaint = rawMaintenance.map(m => {
        let inheritingData: any = {};
        const ticketMatch = m.notes?.match(/phiếu #([a-f0-9]+)/i);
        if (ticketMatch && ticketMatch[1]) {
            const linkedRepair = repairMap.get(ticketMatch[1]);
            if (linkedRepair) {
                inheritingData = {
                    materials: linkedRepair.materials,
                    performer: linkedRepair.performer || m.performer,
                    task_name: m.task_name && m.task_name.includes('Bảo dưỡng định kỳ') && linkedRepair.task_name ? linkedRepair.task_name : m.task_name
                };
            }
        }
        return { ...m, ...inheritingData };
    });

    const allUnifiedLogs = [...repairLogs, ...processedMaint].map((log: any) => {
        const taskName = log.task_name || (log.hours_at_maintenance ? `Bảo dưỡng định kỳ ${log.hours_at_maintenance}h` : 'Bảo dưỡng');
        const lowerTask = taskName.toLowerCase();
        const lowerNotes = (log.notes || '').toLowerCase();
        const repairKeywords = ['sửa chữa', 'thay lốp', 'làm lốp', 'đường hơi', 'quạt gió', 'hỏng', 'điều hòa', 'ắc quy', 'đèn', 'gầm', 'máy phát', 'vào xưởng', 'két nước', 'thủy lực', 'đề', 'nạp', 'phanh', 'lỗi', 'xịt rùa', 'mơ bin', 'côn', 'bi'];
        const isRepairContent = repairKeywords.some(kw => lowerTask.includes(kw) || lowerNotes.includes(kw)) && !lowerTask.includes('bảo dưỡng');
        let finalType = log.type || 'maintenance';
        if (isRepairContent) finalType = 'repair';
        if (lowerTask.includes('bảo dưỡng') || lowerNotes.includes('bảo dưỡng') || lowerTask.includes('thay dầu') || lowerTask.includes('thay lọc')) finalType = 'maintenance';
        return { ...log, task_name: taskName, type: finalType, materials: (log.materials || []).filter((m: any) => m.name && m.name !== '-') };
    });

    // Helper to format date safely and robustly
    const safeFormatDate = (dateVal: any, formatStr: string, fallback = 'no-date') => {
        if (!dateVal) return fallback;
        const d = new Date(dateVal);
        if (!isValid(d) || isNaN(d.getTime())) return fallback;
        try {
            return format(d, formatStr);
        } catch (e) {
            return fallback;
        }
    };

    const uniqueLogsMap = new Map();
    allUnifiedLogs.forEach(entry => {
        const dateStr = safeFormatDate(entry.date, 'yyyy-MM-dd');
        const ticketMatch = entry.notes?.match(/phiếu #([a-f0-9]+)/i);
        const ticketId = ticketMatch ? ticketMatch[1].slice(0, 8) : (entry.type === 'repair' && entry.id ? entry.id.slice(0, 8) : null);
        let key = ticketId ? `${dateStr}_${entry.machine_code}_${ticketId}` : `${dateStr}_${entry.machine_code}_${entry.task_name.trim().toLowerCase().slice(0, 20)}`;
        const existing = uniqueLogsMap.get(key);
        if (!existing) { uniqueLogsMap.set(key, entry); return; }
        const getScore = (e: any) => {
            let s = 0;
            if (Array.isArray(e.materials) && e.materials.length > 0) s += 100;
            if (e.performer && e.performer !== 'N/A') s += 50;
            if (e.type === 'maintenance' && (e.task_name.includes('Bảo dưỡng') || e.task_name.includes('Thay'))) s += 20;
            if (e.id && e.id.length > 20) s += 10;
            return s;
        };
        if (getScore(entry) > getScore(existing)) uniqueLogsMap.set(key, entry);
    });

    const dedupedLogs = Array.from(uniqueLogsMap.values());

    console.log(`[MaintenancePage] Scoping Summary:
      - Repair tickets query status: ${repairRes.error ? 'ERROR' : 'SUCCESS'} (${repairRes.data?.length || 0} rows)
      - Maintenance history query status: ${maintRes.error ? 'ERROR' : 'SUCCESS'} (${maintRes.data?.length || 0} rows)
      - Deduped logs total count: ${dedupedLogs.length}`);

    return <MaintenancePageContent initialLogs={dedupedLogs} />
}
