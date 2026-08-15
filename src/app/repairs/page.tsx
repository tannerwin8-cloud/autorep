import { Metadata } from "next"
import { supabaseServer } from "@/lib/supabaseServer"
import { RepairManager } from "@/components/repairs/RepairManager"

export const metadata: Metadata = {
    title: "Phiếu sửa chữa",
    description: "Quản lý sửa chữa thiết bị",
}

export const dynamic = 'force-dynamic';

type SearchParams = { [key: string]: string | string[] | undefined }

export default async function RepairsPage({
    searchParams,
}: {
    searchParams: SearchParams
}) {
    // Next.js 15 await searchParams
    const resolvedParams = await searchParams
    const { from, to, status, project, search, department, company } = resolvedParams

    const vnOffset = 7 * 60 * 60 * 1000; // GMT+7
    const today = new Date(Date.now() + vnOffset).toISOString().split('T')[0]
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000 + vnOffset).toISOString().split('T')[0]

    const fromDate = (from as string) || thirtyDaysAgo
    const toDate = (to as string) || today

    // Helper to fetch filtered tickets on DB-level with machine details joined directly (instantly optimizes response speed)
    const fetchFilteredTickets = async () => {
        let allData: any[] = [];
        let fromIdx = 0;
        const step = 1000;

        const fromIso = `${fromDate}T00:00:00+07:00`;
        const toIso = `${toDate}T23:59:59+07:00`;

        while (true) {
            let query = supabaseServer
                .from('repair_tickets')
                .select('*, machines(id, code, name, current_hours, status, project_name, department, department_id, current_km, project_id, maintenance_interval, next_maintenance_hours, odo_gio_bd_ke_tiep, maintenance_status), material_tickets(ticket_code)')
                .range(fromIdx, fromIdx + step - 1);

            // Pre-filter on database level using compound nested OR to precisely match in-memory logic
            query = query.or(
                `and(entry_time.gte.${fromIso},entry_time.lte.${toIso}),` +
                `and(entry_time.is.null,request_date.gte.${fromIso},request_date.lte.${toIso}),` +
                `and(entry_time.is.null,request_date.is.null,created_at.gte.${fromIso},created_at.lte.${toIso})`
            );

            // Order deterministically descending by entry_time, request_date, and created_at
            query = query
                .order('entry_time', { ascending: false, nullsFirst: false })
                .order('request_date', { ascending: false, nullsFirst: false })
                .order('created_at', { ascending: false });

            const { data, error } = await query;
            if (error) throw error;

            if (data && data.length > 0) {
                allData = [...allData, ...data];
                if (data.length < step) break;
            } else {
                break;
            }
            fromIdx += step;
        }

        return allData;
    };


    // 1. Fetch all required data in parallel (without loading entire machines/projects database)
    let digitalTickets: any[] = [];
    let departmentDescriptions: any[] = [];

    try {
        const [ticketsResult, descResult] = await Promise.all([
            fetchFilteredTickets(),
            supabaseServer.from('description').select('*')
        ]);

        digitalTickets = ticketsResult;
        departmentDescriptions = descResult.data || [];

        // Sort in memory descending by entry_time / request_date / created_at
        digitalTickets.sort((a: any, b: any) => {
            const dateA = new Date(a.entry_time || a.request_date || a.created_at || 0).getTime();
            const dateB = new Date(b.entry_time || b.request_date || b.created_at || 0).getTime();
            return dateB - dateA;
        });
    } catch (e) {
        console.error("Error fetching data in parallel:", e);
    }

    digitalTickets = digitalTickets.filter((t: any) => {
        const entryTime = t.entry_time || t.request_date || t.created_at;
        if (!entryTime) return true;
        const entryDate = String(entryTime).split('T')[0].split(' ')[0];
        return entryDate >= fromDate && entryDate <= toDate;
    });

    if (status && status !== 'all') {
        digitalTickets = digitalTickets.filter((t: any) => t.status === status);
    }

    // 3. Format Repairs (Use machine data joined directly from database)
    const formattedRepairs = digitalTickets.map((t: any) => {
        const machine = t.machines;
        
        return {
            id: t.id,
            date: t.entry_time || t.request_date || t.created_at,
            description: t.description || "Không có nội dung",
            status: t.status || 'pending',
            machine_code: t.machine_code || machine?.code,
            hours_at_repair: t.odo_hours,
            current_km: t.odo_km,
            machines: machine || { code: t.machine_code },
            image_url: t.image_url || null,
            signature_url: t.signature_url || null,
            operator_name: t.operator_name || "",
            repair_team: t.repair_team || "",
            cause: t.solution, // Mirroring Firestore field name
            is_digital: true,
            type: t.type,
            ticket_code: t.material_tickets?.[0]?.ticket_code || t.ticket_code || ""
        }
    });

    // 4. Final Filters (Project, Dept, Company, Search)
    let finalRepairs = formattedRepairs;

    if (company === 'vinalpha') {
        finalRepairs = finalRepairs.filter(r => r.machines?.project_name?.toLowerCase().includes('vinalpha'));
    } else if (company === 'vincons') {
        finalRepairs = finalRepairs.filter(r => !r.machines?.project_name?.toLowerCase().includes('vinalpha'));
    }

    if (project && project !== 'all') {
        finalRepairs = finalRepairs.filter(r => r.machines?.project_name === project);
    }
    if (department && department !== 'all') {
        finalRepairs = finalRepairs.filter(r => r.machines?.department === department);
    }

    if (search) {
        const term = (search as string).toLowerCase()
        finalRepairs = finalRepairs.filter(r =>
            r.machine_code?.toLowerCase().includes(term) ||
            r.description?.toLowerCase().includes(term) ||
            r.machines?.name?.toLowerCase().includes(term) ||
            r.operator_name?.toLowerCase().includes(term) ||
            r.ticket_code?.toLowerCase().includes(term)
        )
    }

    return (
        <div className="p-6">
            <RepairManager
                initialRepairs={finalRepairs}
                projects={[]}
                departments={[]}
                departmentDescriptions={departmentDescriptions}
                machinesList={[]}
                serverParams={{
                    from: from as string,
                    to: to as string,
                    status: status as string,
                    project: project as string,
                    search: search as string,
                    department: department as string,
                    company: company as string
                }}
            />
        </div>
    )
}
