"use server";

import { supabaseServer } from "@/lib/supabaseServer";
import { requireRole } from "./authActions";

import { logAudit } from "@/lib/auditLogger";
import { SubmitRepairTicketSchema, UpdateRepairTicketSchema } from "@/lib/validations/zodSchemas";

/**
 * Xoá phiếu sửa chữa
 */
export async function deleteRepairAction(repairId: string) {
    try {
        const session = await requireRole(['super_admin']); // Guard: Chỉ super_admin mới xoá được phiếu sửa chữa
        
        // Fetch repair details before deleting to log it
        const { data: oldData } = await supabaseServer.from("repair_tickets").select("ticket_number, status").eq("id", repairId).single();

        const { error } = await supabaseServer.from("repair_tickets").delete().eq("id", repairId);
        if (error) throw error;

        // Ghi Log Audit
        if (session.username && session.role) {
            await logAudit({
                action: 'DELETE_REPAIR_TICKET',
                resource_id: repairId,
                resource_type: 'repair_tickets',
                actor_username: session.username,
                actor_role: session.role,
                details: { ticket_number: oldData?.ticket_number }
            });
        }

        return { success: true };
    } catch (error: any) {
        console.error("Action error deleting repair:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Cập nhật mã phiếu vật tư cho phiếu sửa chữa
 */
export async function updateRepairTicketCodeAction(repairId: string, tempTicketCode: string) {
    try {
        await requireRole(['super_admin', 'admin', 'admin_tong', 'phong_vt', 'pho_giam_doc', 'giam_doc']); // Guard
        const { data: snapshot } = await supabaseServer.from("material_tickets")
            .select("*")
            .eq("repair_ticket_id", repairId)
            .limit(1);

        let oldTicketCode = null;
        let matTicketId = null;

        if (snapshot && snapshot.length > 0) {
            const doc = snapshot[0];
            oldTicketCode = doc.ticket_code;
            matTicketId = doc.id;

            if (oldTicketCode !== tempTicketCode) {
                await supabaseServer.from("material_tickets")
                    .update({ ticket_code: tempTicketCode })
                    .eq("id", matTicketId);
            }
        } else if (tempTicketCode.trim()) {
            const { data: newDoc, error: insertError } = await supabaseServer.from("material_tickets")
                .insert({
                    repair_ticket_id: repairId,
                    ticket_code: tempTicketCode,
                    status: 'pending'
                }).select().single();
            if (insertError) throw insertError;
            matTicketId = newDoc.id;

            const idVariants = [
                `REPAIR-${matTicketId}`,
                matTicketId,
                `REPAIR-${repairId}`,
                repairId
            ];
            
            await supabaseServer.from("inventory_transactions")
                .update({ reference_code: tempTicketCode })
                .in("reference_code", idVariants);
        }

        if (tempTicketCode.trim()) {
            const possibleOldRefs = [
                oldTicketCode,
                matTicketId ? `REPAIR-${matTicketId}` : null,
                matTicketId,
                `REPAIR-${repairId}`,
                repairId
            ].filter(Boolean) as string[];

            for (const oldRef of possibleOldRefs) {
                if (oldRef === tempTicketCode) continue;
                await supabaseServer.from("inventory_transactions")
                    .update({ reference_code: tempTicketCode })
                    .eq("reference_code", oldRef);
            }
        }
        
        return { success: true };
    } catch (error: any) {
        console.error("Action error updating ticket code:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Cập nhật toàn bộ thông tin phiếu sửa chữa kèm vật tư
 */
export async function updateRepairTicketAction(p: {
    p_ticket_id: string;
    p_status: string;
    p_service_type: string;
    p_operator_name: string;
    p_repair_team: string;
    p_description: string;
    p_solution: string;
    p_odo_hours: number;
    p_odo_km: number;
    p_entry_time: string;
    p_completion_time: string | null;
    p_image_url: string;
    p_materials: any[];
    p_team_leader: string | null;
    p_warehouse_keeper: string | null;
}) {
    try {
        const parsed = UpdateRepairTicketSchema.safeParse(p);
        if (!parsed.success) {
            console.error("[Zod Validation Error]", parsed.error.flatten());
            return { 
                success: false, 
                error: "Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.", 
                validationErrors: parsed.error.flatten().fieldErrors 
            };
        }
        
        const validP = parsed.data;

        const { error: updateError } = await supabaseServer.from("repair_tickets").update({
            status: validP.p_status,
            type: validP.p_service_type,
            operator_name: validP.p_operator_name,
            repair_team: validP.p_repair_team,
            description: validP.p_description,
            solution: validP.p_solution,
            odo_hours: validP.p_odo_hours,
            odo_km: validP.p_odo_km,
            entry_time: validP.p_entry_time,
            completion_time: validP.p_completion_time,
            image_url: validP.p_image_url,
            team_leader: validP.p_team_leader,
            warehouse_keeper: validP.p_warehouse_keeper,
            updated_at: new Date().toISOString()
        }).eq("id", validP.p_ticket_id);

        if (updateError) throw updateError;

        const { data: mtSnapshot } = await supabaseServer.from("material_tickets")
            .select("id")
            .eq("repair_ticket_id", p.p_ticket_id)
            .limit(1);
        
        let mtId;
        if (!mtSnapshot || mtSnapshot.length === 0) {
            if (p.p_materials.length > 0) {
                const { data: newMt, error: mtError } = await supabaseServer.from("material_tickets").insert({
                    repair_ticket_id: p.p_ticket_id,
                    ticket_code: `VT-${p.p_ticket_id.substring(0, 8).toUpperCase()}`,
                    status: 'pending',
                }).select().single();
                if (mtError) throw mtError;
                mtId = newMt.id;
            }
        } else {
            mtId = mtSnapshot[0].id;
        }

        if (mtId) {
            await supabaseServer.from("material_ticket_items").delete().eq("material_ticket_id", mtId);

            if (p.p_materials.length > 0) {
                const itemsToInsert = p.p_materials.map((m, idx) => ({
                    material_ticket_id: mtId,
                    ...m,
                    item_order: idx + 1,
                }));
                await supabaseServer.from("material_ticket_items").insert(itemsToInsert);
            }
        }
        return { success: true };
    } catch (error: any) {
        console.error("Action error updating repair ticket:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Lấy danh sách người ký (Signers) từ Supabase
 */
export async function getFilteredSignersAction() {
    try {
        const { data: signers, error } = await supabaseServer.from("report_signers").select("*");
        if (error) throw error;
        return { success: true, data: signers };
    } catch (error: any) {
        console.error("Action error fetching signers:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Tạo mới phiếu sửa chữa kèm vật tư
 */
export async function submitRepairTicketAction(p: {
    p_machine_id: string;
    p_machine_code: string;
    p_entry_time: string;
    p_odo_hours: number;
    p_odo_km: number;
    p_operator_name: string;
    p_description: string;
    p_service_type: string;
    p_image_url: string | null;
    p_signature_url: string | null;
    p_project_id?: string | number | null;
    p_project_name?: string;
    p_materials?: any[];
    p_ticket_code?: string;
    p_is_workshop_mode?: boolean;
    p_is_external_purchase_mode?: boolean;
}) {
    try {
        const parsed = SubmitRepairTicketSchema.safeParse(p);
        if (!parsed.success) {
            console.error("[Zod Validation Error]", parsed.error.flatten());
            return { 
                success: false, 
                error: "Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.", 
                validationErrors: parsed.error.flatten().fieldErrors 
            };
        }
        
        const validP = parsed.data;

        const projectIdVal = typeof validP.p_project_id === 'number'
            ? validP.p_project_id
            : (validP.p_project_id ? parseInt(validP.p_project_id, 10) : null);

        const { data: result, error: rpcErr } = await supabaseServer.rpc("submit_repair_ticket_v3", {
            p_machine_id: validP.p_machine_id,
            p_machine_code: validP.p_machine_code,
            p_entry_time: validP.p_entry_time,
            p_odo_hours: validP.p_odo_hours,
            p_odo_km: validP.p_odo_km,
            p_operator_name: validP.p_operator_name,
            p_description: validP.p_description,
            p_service_type: validP.p_service_type,
            p_image_url: validP.p_image_url,
            p_signature_url: validP.p_signature_url,
            p_project_id: projectIdVal,
            p_project_name: validP.p_project_name || null,
            p_materials: validP.p_materials || [],
            p_ticket_code: validP.p_ticket_code || `VT-${Date.now().toString().slice(-6)}`,
            p_is_workshop_mode: validP.p_is_workshop_mode || false,
            p_is_external_purchase_mode: validP.p_is_external_purchase_mode || false
        });

        if (rpcErr) throw rpcErr;

        if (result && !result.success) {
            throw new Error(result.error || "Lỗi tạo phiếu sửa chữa.");
        }
        
        return { success: true, ticket_id: result.ticket_id };
    } catch (error: any) {
        console.error("Action error submitting repair ticket:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Lấy dữ liệu in phiếu BM01/BM02 (Server Action bypassing RLS)
 */
export async function getRepairTicketPrintDataAction(id: string) {
    try {
        const { data: ticket, error: ticketError } = await supabaseServer
            .from('repair_tickets')
            .select('*, machines(*), repair_ticket_items(*), material_tickets(ticket_code)')
            .eq('id', id)
            .single();

        if (ticketError) throw ticketError;

        const { data: mTickets } = await supabaseServer
            .from('material_tickets')
            .select('*, material_ticket_items(*)')
            .eq('repair_ticket_id', id)
            .order('created_at', { ascending: false });

        const { data: signers } = await supabaseServer
            .from('report_signers')
            .select('*');

        return { 
            success: true, 
            ticket, 
            mTickets: mTickets || [], 
            signers: signers || [] 
        };
    } catch (error: any) {
        console.error("Action error fetching print data:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Tìm máy móc cho form công khai (Bypass RLS)
 */
export async function searchPublicMachineAction(searchCode: string, selectedProject: string) {
    try {
        let query = supabaseServer
            .from('machines')
            .select('*')
            .ilike('code', `${searchCode}%`);
        
        if (selectedProject !== "all") {
            query = query.eq('project_name', selectedProject);
        }

        const { data, error } = await query.limit(1).maybeSingle();
        if (error) throw error;
        
        return { data };
    } catch (error: any) {
        console.error("searchPublicMachineAction error:", error);
        return { error: error.message };
    }
}

/**
 * Lấy danh sách dự án cho form công khai (Bypass RLS)
 */
export async function getPublicProjectsAction() {
    try {
        const { data: projData, error: projError } = await supabaseServer
            .from('projects')
            .select('name');
            
        let projectList: string[] = [];
        if (projData && !projError) {
            projectList = projData.map(p => p.name).filter(Boolean) as string[];
        }

        const { data: machData, error: machError } = await supabaseServer
            .from('machines')
            .select('project_name');
            
        if (machData && !machError) {
            const machProjects = machData.map(d => d.project_name).filter(Boolean) as string[];
            projectList = [...projectList, ...machProjects];
        }

        const uniqueProjects = Array.from(new Set(projectList)).sort();
        return { data: uniqueProjects };
    } catch (error: any) {
        console.error("getPublicProjectsAction error:", error);
        return { error: error.message };
    }
}
