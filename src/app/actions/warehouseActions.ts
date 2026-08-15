"use server";

import { supabaseServer } from "@/lib/supabaseServer";

interface TransactionItem {
    materialId: string;
    quantity: number;
    locationCode?: string;
}

interface WarehouseTransactionParams {
    items: TransactionItem[];
    transactionType: 'IN' | 'OUT';
    selectedCompany: 'VINCONS' | 'VINALPHA';
    referenceCode?: string;
    transactionDate?: string;
    userId?: string | null;
    projectId?: string | null;
}

import { z } from 'zod';

const transactionItemSchema = z.object({
    materialId: z.string().min(1, "Mã vật tư không hợp lệ"),
    quantity: z.number().positive("Số lượng phải lớn hơn 0"),
    locationCode: z.string().optional()
});

const warehouseTransactionSchema = z.object({
    items: z.array(transactionItemSchema).min(1, "Phải có ít nhất 1 vật tư để tạo phiếu"),
    transactionType: z.enum(['IN', 'OUT']),
    selectedCompany: z.enum(['VINCONS', 'VINALPHA']),
    referenceCode: z.string().optional(),
    transactionDate: z.string().optional(),
    userId: z.string().nullable().optional(),
    projectId: z.string().nullable().optional()
});

export async function processWarehouseTransactionAction(rawParams: WarehouseTransactionParams) {
    try {
        // 1. Validation & Sanitization: Parse the raw input through Zod schema
        const params = warehouseTransactionSchema.parse(rawParams);

        const { 
            items, 
            transactionType, 
            selectedCompany, 
            referenceCode, 
            transactionDate, 
            userId, 
            projectId 
        } = params;

        const { cookies } = require('next/headers');
        const cookieStore = await cookies();
        const username = cookieStore.get('vincons_username')?.value;
        let resolvedUserId = userId;
        
        if (username) {
            const { data: u } = await supabaseServer.from('users').select('id, username').eq('username', username).single();
            if (u) resolvedUserId = u.id.toString();
        }
        const txDate = transactionDate
            ? new Date(`${transactionDate}T${new Date().toTimeString().slice(0, 8)}`).toISOString()
            : new Date().toISOString();

        for (const item of items) {
            const { data: materialDoc, error: materialError } = await supabaseServer
                .from("warehouse_materials")
                .select("*")
                .eq("id", item.materialId)
                .single();

            if (materialError || !materialDoc) {
                throw new Error(`Vật tư ID ${item.materialId} không tồn tại.`);
            }

            const diff = transactionType === 'IN' ? item.quantity : -item.quantity;

            // ✅ FIX: Kiểm tra tồn kho theo đúng công ty đang xuất, không dùng cột stock tổng
            if (transactionType === 'OUT') {
                const companyStock = selectedCompany === 'VINCONS'
                    ? (materialDoc.stock_vincons || 0)
                    : (materialDoc.stock_vinalpha || 0);
                if (companyStock < item.quantity) {
                    throw new Error(
                        `Tồn kho ${selectedCompany} của "${materialDoc.name || materialDoc.code}" chỉ còn ${companyStock} ${materialDoc.unit || ''}, không đủ để xuất ${item.quantity}!`
                    );
                }
            }

            // ✅ FIX: Tính lại từng cột theo công ty, sau đó tổng stock = vincons + vinalpha
            const newStockVincons = selectedCompany === 'VINCONS'
                ? (materialDoc.stock_vincons || 0) + diff
                : (materialDoc.stock_vincons || 0);
            const newStockVinalpha = selectedCompany === 'VINALPHA'
                ? (materialDoc.stock_vinalpha || 0) + diff
                : (materialDoc.stock_vinalpha || 0);

            const updatePayload: any = {
                stock_vincons: newStockVincons,
                stock_vinalpha: newStockVinalpha,
                stock: newStockVincons + newStockVinalpha, // Luôn tính lại tổng chính xác
                updated_at: new Date().toISOString()
            };

            if (transactionType === 'IN' && item.locationCode?.trim()) {
                updatePayload.location_code = item.locationCode.trim().toUpperCase();
            }

            const { error: updateError } = await supabaseServer
                .from("warehouse_materials")
                .update(updatePayload)
                .eq("id", item.materialId);

            if (updateError) throw updateError;

            const { error: insertError } = await supabaseServer
                .from("inventory_transactions")
                .insert({
                    material_id: item.materialId,
                    transaction_type: transactionType,
                    quantity: item.quantity,
                    company: selectedCompany,
                    reference_code: referenceCode || null,
                    created_by: resolvedUserId || null,
                    created_at: txDate,
                    project_id: projectId || null,
                    material_name: materialDoc.name || "",
                    material_code: materialDoc.code || ""
                });

            if (insertError) throw insertError;
        }

        return { success: true };
    } catch (error: any) {
        console.error("Action error processing warehouse transaction:", error);
        return { success: false, error: error.message };
    }
}

export async function updateMaterialCompatibleModelsAction(materialId: string, models: string[]) {
    try {
        const { error } = await supabaseServer
            .from("warehouse_materials")
            .update({
                compatible_models: models,
                updated_at: new Date().toISOString()
            })
            .eq("id", materialId);
            
        if (error) throw error;
        return { success: true };
    } catch (error: any) {
        console.error("Action error updating material models:", error);
        return { success: false, error: error.message };
    }
}

export async function syncWarehouseModelsFromMaintenanceAction() {
    try {
        const { data: standardsSnap, error: standardsError } = await supabaseServer
            .from("maintenance_standards")
            .select("*");
            
        if (standardsError) throw standardsError;

        const standards = (standardsSnap || []).filter(d => d.model_ref && d.material_code);

        const modelToMaterials = new Map<string, Set<string>>();
        standards.forEach(s => {
            if (!modelToMaterials.has(s.model_ref)) {
                modelToMaterials.set(s.model_ref, new Set());
            }
            modelToMaterials.get(s.model_ref)?.add(s.material_code);
        });

        for (const [model, codes] of modelToMaterials.entries()) {
            for (const code of codes) {
                const { data: materialsSnap } = await supabaseServer
                    .from("warehouse_materials")
                    .select("*")
                    .eq("code", code);
                
                for (const mDoc of (materialsSnap || [])) {
                    const currentModels = mDoc.compatible_models || [];
                    if (!currentModels.includes(model)) {
                        await supabaseServer
                            .from("warehouse_materials")
                            .update({
                                compatible_models: [...currentModels, model],
                                updated_at: new Date().toISOString()
                            })
                            .eq("id", mDoc.id);
                    }
                }
            }
        }
        return { success: true };
    } catch (error: any) {
        console.error("Action error syncing models:", error);
        return { success: false, error: error.message };
    }
}

export async function processStockTakeVariancesAction(params: {
    p_variances: { material_id: string; variance: number; project_id?: any }[];
    p_user_id: string | null;
    p_company: 'VINCONS' | 'VINALPHA';
}) {
    const { p_variances, p_user_id, p_company } = params;
    try {
        const now = new Date().toISOString();
        for (const item of p_variances) {
            const { data: materialDoc, error: materialError } = await supabaseServer
                .from("warehouse_materials")
                .select("*")
                .eq("id", item.material_id)
                .single();
                
            if (materialError || !materialDoc) continue;

            const variance = item.variance;

            // ✅ FIX: Tính lại từng cột, sau đó tổng stock = vincons + vinalpha (không dùng delta trên cột stock cũ)
            const newStockVincons = p_company === 'VINCONS'
                ? (materialDoc.stock_vincons || 0) + variance
                : (materialDoc.stock_vincons || 0);
            const newStockVinalpha = p_company === 'VINALPHA'
                ? (materialDoc.stock_vinalpha || 0) + variance
                : (materialDoc.stock_vinalpha || 0);

            const updatePayload: any = {
                stock_vincons: newStockVincons,
                stock_vinalpha: newStockVinalpha,
                stock: newStockVincons + newStockVinalpha,
                updated_at: new Date().toISOString()
            };
            
            const { error: updateError } = await supabaseServer
                .from("warehouse_materials")
                .update(updatePayload)
                .eq("id", item.material_id);
                
            if (updateError) throw updateError;

            const { error: insertError } = await supabaseServer
                .from("inventory_transactions")
                .insert({
                    material_id: item.material_id,
                    transaction_type: variance > 0 ? 'ADJUST_IN' : 'ADJUST_OUT',
                    quantity: Math.abs(variance),
                    company: p_company,
                    reference_code: `STOCK-TAKE-${now.split('T')[0]}`,
                    created_by: p_user_id,
                    created_at: now,
                    project_id: item.project_id || null,
                    material_name: materialDoc.name || "",
                    material_code: materialDoc.code || ""
                });
                
            if (insertError) throw insertError;
        }
        return { success: true };
    } catch (error: any) {
        console.error("Action error processing stock take variances:", error);
        return { success: false, error: error.message };
    }
}
