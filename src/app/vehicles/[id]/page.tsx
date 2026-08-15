import { createClient } from "@/utils/supabase/server"
import { supabaseServer } from "@/lib/supabaseServer"
import { notFound } from "next/navigation"
import { VehicleDetailManager } from "@/components/vehicles/VehicleDetailManager"

export const dynamic = 'force-dynamic';

interface VehicleDetailPageProps {
    params: Promise<{
        id: string
    }>
}

export default async function VehicleDetailPage({ params }: VehicleDetailPageProps) {
    // Next.js 15: params is now a Promise, must await
    const { id } = await params
    console.log(`[VehicleDetail] Querying machine for ID: ${id}`);
    const supabase = await createClient()

    // 1. Fetch Machine Details - Try by ID (UUID) first, then by code
    let machine = null

    // Try fetching by ID (UUID) using Service Role to bypass RLS if it's blocking
    const { data: machineById, error: errorById } = await supabaseServer
        .from("machines")
        .select("*")
        .eq("id", id)
        .maybeSingle()

    if (machineById) {
        machine = machineById
    } else {
        if (errorById) console.log(`[VehicleDetail] ID fetch failed for ${id}: ${errorById.message}`);

        // If not found by ID, try by code (Legacy support or search by plate)
        const { data: machineByCode, error: errorByCode } = await supabaseServer
            .from("machines")
            .select("*")
            .eq("code", id)
            .maybeSingle()

        machine = machineByCode
        if (!machine && errorByCode) {
            console.log(`[VehicleDetail] Code fetch failed for ${id}: ${errorByCode.message}`);
        }
    }

    if (!machine) {
        console.error("Machine not found even with Service Role:", id);
        notFound()
    }

    // 2. Fetch History (Maintenance + Repair) from Unified Tables
    const [maintRes, repairRes] = await Promise.all([
        supabaseServer
            .from("maintenance_history")
            .select("*")
            .or(`machine_id.eq.${machine.id},machine_code.eq.${machine.code}`)
            .order("date", { ascending: false }),
        supabaseServer
            .from("repair_tickets") // New Source
            .select(`
                *,
                repair_ticket_items (*),
                material_tickets (
                    *,
                    material_ticket_items (*)
                )
            `)
            .eq("machine_id", machine.id)
            .order("entry_time", { ascending: false })
    ]);

    console.log(`[VehicleDetail-Audit] Query results for machine ${machine.code} (${machine.id}):`);
    console.log(`  - maintenance_history count: ${maintRes.data?.length ?? 0}`);
    if (maintRes.error) {
        console.error(`  - maintenance_history error:`, maintRes.error);
    }
    console.log(`  - repair_tickets count: ${repairRes.data?.length ?? 0}`);
    if (repairRes.error) {
        console.error(`  - repair_tickets error:`, repairRes.error);
    }

    // Map & Group Maintenance History (Consolidate same Day + Hours)
    const groupedMaint = new Map();
    (maintRes.data || []).forEach((h: any) => {
        const date = h.date;
        const hours = h.hours_at_maintenance || 0;
        const key = `${date}_${hours}`;

        const task = h.task_name || `Bảo dưỡng ${h.maintenance_level}h`;

        if (!groupedMaint.has(key)) {
            groupedMaint.set(key, {
                id: h.id,
                date: date,
                hours_at_maintenance: hours,
                km_at_maintenance: h.km_at_maintenance || 0,
                maintenance_level: h.maintenance_level || 'Bảo dưỡng',
                task_names: new Set([task]),
                notes: h.notes ? [h.notes] : [],
                cost: h.cost || 0
            });
        } else {
            const existing = groupedMaint.get(key);
            if (task) existing.task_names.add(task);
            if (h.notes && !existing.notes.includes(h.notes)) existing.notes.push(h.notes);
            existing.cost += (h.cost || 0);
        }
    });

    const maintItems = Array.from(groupedMaint.values()).map((item: any) => ({
        ...item,
        task_name: Array.from(item.task_names).join('\n'),
        notes: item.notes.join('\n')
    }));

    // Map Repair History (Flat Map from Tickets)
    const repairItems = (repairRes.data || []).map((t: any) => {
        const date = t.entry_time || t.created_at;

        // Collect Issues
        const issues = t.repair_ticket_items?.map((i: any) => i.request_content).join('; ') || 'Sửa chữa';

        // Collect Solutions/Causes
        const solutions = t.repair_ticket_items?.map((i: any) => i.technical_solution).filter(Boolean).join('; ');

        // Collect Materials
        let materialNotes: string[] = [];
        t.material_tickets?.forEach((mt: any) => {
            mt.material_ticket_items?.forEach((mti: any) => {
                materialNotes.push(`- ${mti.material_name} (${mti.quantity_requested} ${mti.unit})`);
            });
        });

        // Construct Notes
        const notes = [
            t.description,
            solutions ? `Giải pháp: ${solutions}` : '',
            t.repair_team ? `Thực hiện: ${t.repair_team}` : '',
            ...materialNotes
        ].filter(Boolean).join('\n');

        return {
            id: t.id,
            date: date,
            hours_at_maintenance: t.odo_hours,
            km_at_maintenance: t.odo_km,
            maintenance_level: t.type === 'maintenance' ? 'Bảo dưỡng' : 'Sửa chữa',
            task_name: issues,
            notes: notes,
            cost: 0 // We don't track cost in tickets yet easily
        }
    });

    // Combine and sort
    // Combine and sort, deduplicating if some maintenance records were synced from tickets
    // We prioritize repairItems because they have more detailed linked data
    const history = [
        ...maintItems.filter(m => !m.notes?.includes("Tạo từ phiếu sửa chữa")),
        ...repairItems
    ].sort((a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    // 3. Fetch Maintenance Standards by model (new schema uses machine_model)
    const { data: standards } = await supabaseServer
        .from("maintenance_standards")
        .select("*")
        .eq("machine_model", machine.model || machine.code)
        .order("interval_hours", { ascending: true })

    // Calculate Next Maintenance
    let nextMaintenanceHours = 500 // Default fallback
    if (standards && standards.length > 0) {
        const upcoming = standards.find(s => s.interval_hours > (machine.current_hours || 0))
        if (upcoming) {
            nextMaintenanceHours = upcoming.interval_hours
        } else {
            // Take highest standard or calculate next 500h interval
            const maxStandard = Math.max(...standards.map(s => s.interval_hours))
            nextMaintenanceHours = Math.max(
                maxStandard,
                Math.ceil(((machine.current_hours || 0) + 1) / 500) * 500
            )
        }
    } else {
        nextMaintenanceHours = Math.ceil(((machine.current_hours || 0) + 1) / 500) * 500
    }

    // 4. Fetch daily logs for this machine
    const { data: dailyLogs } = await supabaseServer
        .from("daily_logs")
        .select("date")
        .or(`machine_id.eq.${machine.id},machine_code.eq.${machine.code}`)
        .order("date", { ascending: false })
        .limit(1)

    const lastDailyLogDate = dailyLogs && dailyLogs.length > 0 ? dailyLogs[0].date : null
    const latestHistoryDate = history.length > 0 ? history[0].date : null;

    // Determine the most recent date from daily logs or history
    let lastLogDate = lastDailyLogDate;
    if (latestHistoryDate) {
        if (!lastLogDate || new Date(latestHistoryDate) > new Date(lastLogDate)) {
            lastLogDate = latestHistoryDate;
        }
    }


    return (
        <VehicleDetailManager
            machine={machine}
            history={history}
            nextMaintenanceHours={nextMaintenanceHours}
            lastLogDate={lastLogDate}
        />
    )
}
