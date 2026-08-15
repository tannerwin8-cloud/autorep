import * as XLSX from 'xlsx';
import prisma from '@/lib/prisma';
import { adminDb } from '@/lib/firebaseAdmin';
import { supabaseServer } from '@/lib/supabaseServer';
import crypto from 'crypto';

export interface ImportResult {
    total_rows: number;
    success_rows: number;
    failed_rows: number;
    errors: { sheet: string, row: number, message: string }[];
    details?: { [sheet: string]: { type: string, total: number, success: number, failed: number } };
    imported_data?: { sheet: string, type: string, data: any[] }[];
}

export class ExcelImportService {
    /**
     * Quy tắc 1: Normalize tên sheet theo chuẩn
     * - Lowercase
     * - Trim spaces
     * - Gộp nhiều space thành 1
     */
    private static normalizeSheetName(name: string): string {
        if (!name) return "";
        return name.toLowerCase().trim().replace(/\s+/g, ' ').normalize('NFC');
    }

    static async processWorkbook(buffer: Buffer, dateFormat: string = 'DDMMYYYY', dryRun: boolean = false): Promise<ImportResult> {
        const t0 = performance.now();
        console.log('🚀 ExcelImportService: Starting process...');
        console.log(`📅 Date Format: ${dateFormat}`);

        const result: ImportResult = {
            total_rows: 0,
            success_rows: 0,
            failed_rows: 0,
            errors: [],
            details: {},
            imported_data: []
        };

        try {
            // Self-Healing: Auto-ensure maintenance_history RLS policies are correct and up-to-date
            if (!dryRun) {
                try {
                    console.log('[Audit] Ensuring maintenance_history RLS policies are correct and up-to-date...');
                    await prisma.$executeRawUnsafe(`
                        ALTER TABLE public.maintenance_history ENABLE ROW LEVEL SECURITY;
                        DROP POLICY IF EXISTS "RLS_MaintenanceHistory_Select" ON public.maintenance_history;
                        DROP POLICY IF EXISTS "RLS_MaintenanceHistory_All" ON public.maintenance_history;
                        DROP POLICY IF EXISTS "Auth manage maintenance" ON public.maintenance_history;
                        DROP POLICY IF EXISTS "Public view maintenance history" ON public.maintenance_history;
                        DROP POLICY IF EXISTS maintenance_history_access_policy ON public.maintenance_history;
                        
                        CREATE POLICY maintenance_history_access_policy ON public.maintenance_history
                        FOR ALL
                        TO authenticated
                        USING (
                          EXISTS (
                            SELECT 1 FROM public.users 
                            WHERE users.auth_user_id = auth.uid() 
                            AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'warehouse_keeper', 'Admin Tổng')
                          )
                          OR
                          machine_id IN (SELECT id FROM public.machines)
                        );
                        GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_history TO authenticated;
                    `);
                    console.log('[Audit] maintenance_history RLS policies successfully updated/verified.');
                } catch (rlsError: any) {
                    console.error('[Audit] WARNING: Failed to auto-update RLS policies:', rlsError.message);
                }
            }

            const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
            const sheetNames = workbook.SheetNames;

            console.log(`Found ${sheetNames.length} sheets in workbook:`, sheetNames);

            // Duyệt từng sheet để xử lý độc lập
            for (const originalName of sheetNames) {
                const normalizedName = this.normalizeSheetName(originalName);
                console.log(`🔍 Inspecting sheet: "${originalName}" -> Normalized: "${normalizedName}"`);

                let matched = false;

                // 1. Check sheet Sửa chữa (Repairs)
                if (['chi tiết sửa chữa', 'sửa chữa', 'repair', 'sc', 'nhật ký sc'].some(k => normalizedName.includes(k))) {
                    console.log(`Found REPAIR sheet: ${originalName}`);
                    await this.importRepairSheet(workbook.Sheets[originalName], originalName, result, dateFormat, dryRun);
                    matched = true;
                }

                // 2. Check sheet Bảo dưỡng (Maintenance)
                else if (['chi tiết bảo dưỡng', 'bảo dưỡng', 'maintenance', 'maintenance plan', 'kế hoạch', 'vật tư bảo dưỡng', 'bd'].some(k => normalizedName.includes(k))) {
                    console.log(`Found MAINTENANCE sheet: ${originalName}`);
                    await this.importMaintenanceSheet(workbook.Sheets[originalName], originalName, result, dateFormat, dryRun);
                    matched = true;
                }

                // 3. Check sheet Tổng hợp thiết bị (Machines)
                else if (['tổng hợp thiết bị', 'tổng hợp tình trạng tb', 'th tổng hợp tb', 'danh sách thiết bị', 'máy móc', 'machines', 'xe máy'].some(k => normalizedName.includes(k))) {
                    console.log(`Found MACHINES sheet: ${originalName}`);
                    await this.importMachinesSheet(workbook.Sheets[originalName], originalName, result, dateFormat, dryRun);
                    matched = true;
                }

                // 4. Check sheet Nhật trình (Daily Logs)
                else if (['nhật trình', 'daily log', 'hoạt động', 'logs', 'chạy máy'].some(k => normalizedName.includes(k))) {
                    console.log(`Found LOGS sheet: ${originalName}`);
                    await this.importDailyLogSheet(workbook.Sheets[originalName], originalName, result, dateFormat);
                    matched = true;
                }

                // 5. Check sheet Phụ tùng (Parts)
                else if (['danh mục phụ tùng', 'phụ tùng', 'parts', 'vật tư', 'spare part'].some(k => normalizedName.includes(k))) {
                    console.log(`Found PARTS sheet: ${originalName}`);
                    await this.importPartsSheet(workbook.Sheets[originalName], originalName, result);
                    matched = true;
                }

                // 5.5 Check sheet Định mức/Hướng dẫn bảo dưỡng (Maintenance Standards/Guide)
                else if (['hướng dẫn bảo dưỡng', 'định mức bảo dưỡng', 'tiêu chuẩn bảo dưỡng', 'guide', 'standards', 'bảo dưỡng chuẩn', 'mẫu bảo dưỡng'].some(k => normalizedName.includes(k))) {
                    console.log(`Found MAINTENANCE STANDARDS sheet: ${originalName}`);
                    await this.importMaintenanceStandardsSheet(workbook.Sheets[originalName], originalName, result);
                    matched = true;
                }

                // 6. Check sheet Mã lỗi (Error Codes)
                else if (['mã lỗi', 'error codes', 'errors', 'bảng mã lỗi'].some(k => normalizedName.includes(k))) {
                    console.log(`Found ERROR CODES sheet: ${originalName}`);
                    await this.importErrorCodesSheet(workbook.Sheets[originalName], originalName, result);
                    matched = true;
                }

                if (!matched) {
                    // FALLBACK: Detect by content if name doesn't match
                    const data = XLSX.utils.sheet_to_json(workbook.Sheets[originalName], { header: 1 }) as any[][];
                    if (data && data.length > 0) {
                        const topRows = JSON.stringify(data.slice(0, 10)).toLowerCase().normalize('NFC');
                        if (topRows.includes("mã quản lý") || topRows.includes("khối thi công") || topRows.includes("odo giờ hiên tại")) {
                            console.log(`Fallback: Found MACHINES sheet by content: ${originalName}`);
                            await this.importMachinesSheet(workbook.Sheets[originalName], originalName, result, dateFormat, dryRun);
                            matched = true;
                        } else if (
                            topRows.includes("giờ máy bd") || 
                            topRows.includes("mức bảo dưỡng") || 
                            topRows.includes("ngày bảo dưỡng") || 
                            topRows.includes("ngày bd") ||
                            (topRows.includes("mã ts") && topRows.includes("ngày bd")) ||
                            (topRows.includes("mã tài sản") && topRows.includes("ngày bảo dưỡng"))
                        ) {
                            console.log(`Fallback: Found MAINTENANCE sheet by content: ${originalName}`);
                            await this.importMaintenanceSheet(workbook.Sheets[originalName], originalName, result, dateFormat, dryRun);
                            matched = true;
                        } else if (topRows.includes("vật tư bd trong tháng") || topRows.includes("số lượng vt bd") || topRows.includes("đơn vị phụ trách bdtb")) {
                            console.log(`Fallback: Found MAINTENANCE STANDARDS sheet by content: ${originalName}`);
                            await this.importMaintenanceStandardsSheet(workbook.Sheets[originalName], originalName, result);
                            matched = true;
                        } else if (topRows.includes("tình trạng hỏng") || topRows.includes("chi tiết sửa chữa")) {
                            console.log(`Fallback: Found REPAIR sheet by content: ${originalName}`);
                            await this.importRepairSheet(workbook.Sheets[originalName], originalName, result, dateFormat, dryRun);
                            matched = true;
                        }
                    }
                }

                if (!matched) {
                    console.log(`ℹ️ Skipping unrecognized sheet: "${originalName}"`);
                    result.errors.push({
                        sheet: originalName,
                        row: 0,
                        message: `Hệ thống bỏ qua sheet này vì không nhận diện được loại dữ liệu (Vui lòng kiểm tra lại tên Sheet hoặc tiêu đề cột).`
                    });
                }
            }

            console.log(`✅ ExcelImportService: Finished in ${Math.round(performance.now() - t0)}ms`);
            console.log(`📊 Summary: Total=${result.total_rows}, Success=${result.success_rows}, Failed=${result.failed_rows}`);

            // --- SYNCHRONIZE MACHINE STATS (NEW - CRITICAL FIX) ---
            if (!dryRun) {
                try {
                    const machineCodes = new Set<string>();
                    result.imported_data?.forEach(d => {
                        if (Array.isArray(d.data)) {
                            d.data.forEach((r: any) => {
                                const code = r.ma_ts || r.machine_code || r.code;
                                if (code) {
                                    machineCodes.add(String(code).trim());
                                }
                            });
                        }
                    });

                    const uniqueCodes = Array.from(machineCodes).filter(Boolean);
                    if (uniqueCodes.length > 0) {
                        console.log(`Syncing stats for ${uniqueCodes.length} imported machine codes...`);
                        const { data: machines } = await supabaseServer
                            .from('machines')
                            .select('id')
                            .in('code', uniqueCodes);
                        
                        if (machines && machines.length > 0) {
                            const machineIds = machines.map(m => m.id);
                            await this.syncMachineStats(machineIds);
                        }
                    }
                } catch (syncErr: any) {
                    console.error('Failed to sync machine stats:', syncErr);
                }
            }

            return result;

        } catch (error: any) {
            console.error('❌ ExcelImportService generic error:', error.message);
            throw error;
        }
    }

    /**
     * Synchronizes machine stats (current_hours, last_maintenance_hours, etc.)
     * based on their highest values in repair_history and maintenance_history.
     */
    private static async syncMachineStats(machineIds: string[]) {
        if (!machineIds || machineIds.length === 0) return;
        
        console.log(`[Audit] Synchronizing stats for ${machineIds.length} machines...`);
        const uniqueIds = [...new Set(machineIds)].filter(Boolean);
        
        const [repairsRes, maintenanceRes, repairTicketsRes] = await Promise.all([
            supabaseServer
                .from('repair_history')
                .select('machine_id, hours_at_repair, km_at_repair')
                .in('machine_id', uniqueIds),
            supabaseServer
                .from('maintenance_history')
                .select('machine_id, date, hours_at_maintenance, km_at_maintenance')
                .in('machine_id', uniqueIds),
            supabaseServer
                .from('repair_tickets')
                .select('machine_id, odo_hours, odo_km')
                .in('machine_id', uniqueIds)
        ]);

        const repairs = repairsRes.data || [];
        const maintenances = maintenanceRes.data || [];
        const repairTickets = repairTicketsRes.data || [];

        // Build maps of max values
        const maxRepairHours = new Map<string, number>();
        const maxRepairKm = new Map<string, number>();
        
        // From legacy repair history
        repairs.forEach(r => {
            const h = Number(r.hours_at_repair) || 0;
            const k = Number(r.km_at_repair) || 0;
            if (h > (maxRepairHours.get(r.machine_id) || 0)) maxRepairHours.set(r.machine_id, h);
            if (k > (maxRepairKm.get(r.machine_id) || 0)) maxRepairKm.set(r.machine_id, k);
        });

        // From new repair tickets
        repairTickets.forEach(rt => {
            const h = Number(rt.odo_hours) || 0;
            const k = Number(rt.odo_km) || 0;
            if (h > (maxRepairHours.get(rt.machine_id) || 0)) maxRepairHours.set(rt.machine_id, h);
            if (k > (maxRepairKm.get(rt.machine_id) || 0)) maxRepairKm.set(rt.machine_id, k);
        });

        const maxMaintHours = new Map<string, number>();
        const maxMaintKm = new Map<string, number>();
        const latestMaintDate = new Map<string, string>();

        maintenances.forEach(m => {
            const h = Number(m.hours_at_maintenance) || 0;
            const k = Number(m.km_at_maintenance) || 0;
            const d = m.date; // YYYY-MM-DD
            
            if (h > (maxMaintHours.get(m.machine_id) || 0)) maxMaintHours.set(m.machine_id, h);
            if (k > (maxMaintKm.get(m.machine_id) || 0)) maxMaintKm.set(m.machine_id, k);
            
            if (d) {
                const existingDate = latestMaintDate.get(m.machine_id);
                if (!existingDate || d > existingDate) {
                    latestMaintDate.set(m.machine_id, d);
                }
            }
        });

        // Fetch current machine states
        const { data: machines } = await supabaseServer
            .from('machines')
            .select('id, code, current_hours, current_km, last_maintenance_hours, odo_gio_thuc_hien_bd, maintenance_interval, last_maintenance_date')
            .in('id', uniqueIds);

        if (!machines) return;

        const updates = machines.map(m => {
            const repH = maxRepairHours.get(m.id) || 0;
            const repK = maxRepairKm.get(m.id) || 0;
            const mntH = maxMaintHours.get(m.id) || 0;
            const mntK = maxMaintKm.get(m.id) || 0;

            const existingH = Number(m.current_hours) || 0;
            const existingK = Number(m.current_km) || 0;

            const newHours = Math.max(existingH, repH, mntH);
            const newKm = Math.max(existingK, repK, mntK);

            const updatePayload: any = {};
            
            if (newHours > existingH) {
                updatePayload.current_hours = newHours;
            }
            if (newKm > existingK) {
                updatePayload.current_km = newKm;
            }
            
            // Update hours stats if imported value is larger/newer
            if (mntH > 0 && mntH >= (Number(m.last_maintenance_hours) || 0)) {
                updatePayload.last_maintenance_hours = mntH;
                updatePayload.odo_gio_thuc_hien_bd = mntH;
                
                const interval = Number(m.maintenance_interval) || 500;
                updatePayload.next_maintenance_hours = mntH + interval;
            }

            // Sync last maintenance date independently (crucial for date-only imports)
            const mntDate = latestMaintDate.get(m.id);
            if (mntDate && mntDate !== m.last_maintenance_date) {
                updatePayload.last_maintenance_date = mntDate;
                console.log(`[Audit] Updating last_maintenance_date for machine ${m.code} to: ${mntDate}`);
            }

            if (Object.keys(updatePayload).length > 0) {
                return {
                    id: m.id,
                    ...updatePayload
                };
            }
            return null;
        }).filter(Boolean);

        if (updates.length === 0) {
            console.log('[Audit] No machine stats updates required.');
            return;
        }

        console.log(`[Audit] Syncing ${updates.length} machines out of ${uniqueIds.length}...`);

        // Batch update machines table
        const updatePromises = updates.map(up => 
            supabaseServer
                .from('machines')
                .update(up)
                .eq('id', up.id)
        );

        await Promise.all(updatePromises);
        console.log('✅ [Audit] Machine stats synchronization completed.');
    }

    // ==========================================
    // LOGIC IMPORT MÁY & THIẾT BỊ (MỚI)
    // ==========================================
    private static async importMachinesSheet(sheet: XLSX.WorkSheet, sheetName: string, result: ImportResult, dateFormat: string, dryRun: boolean = false) {
        console.log(`⚡ Processing MACHINES sheet: ${sheetName}`);

        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
        if (!data || data.length === 0) return;

        // 1. Tìm Header Row
        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(data.length, 20); i++) {
            const rowStr = JSON.stringify(data[i] || []).toLowerCase().normalize('NFC');
            if (
                rowStr.includes("mã quản lý") ||
                rowStr.includes("mã ts") ||
                rowStr.includes("mã tài sản") ||
                rowStr.includes("mã máy") ||
                rowStr.includes("mã thiết bị") ||
                rowStr.includes("tên thiết bị") ||
                rowStr.includes("tên máy") ||
                rowStr.includes("biển số") ||
                rowStr.includes("danh sách thiết bị")
            ) {
                headerRowIndex = i;
                break;
            }
        }

        if (headerRowIndex === -1) {
            console.error(`❌ Sheet ${sheetName}: Cannot find valid header (Must contain 'Mã TS' or 'Mã máy')`);
            result.errors.push({ sheet: sheetName, row: 0, message: "Không tìm thấy tiêu đề chuẩn (thiếu cột 'Mã TS' hoặc 'Mã máy')" });
            return;
        }

        const headers = data[headerRowIndex];
        const rows = data.slice(headerRowIndex + 1);
        const machinesToUpsert: any[] = [];

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length === 0) continue;

            const rawRecord = this.mapRowToHeaders(headers, row);
            const code = String(rawRecord["mã quản lý"] || rawRecord["mã ts"] || rawRecord["mã tài sản"] || rawRecord["mã tb"] || rawRecord["mã thiết bị"] || "").trim().toUpperCase();

            if (!code) continue;

            // Map and parse numbers safely
            const currentHours = this.parseNumber(rawRecord["odo giờ hiên tại"] || rawRecord["giờ máy"] || rawRecord["số odo giờ"] || rawRecord["hours"] || rawRecord["odo"]);
            const currentKm = this.parseNumber(rawRecord["odo km hiên tại"] || rawRecord["số km"] || rawRecord["odo km"]);
            const lastMaintHours = this.parseNumber(rawRecord["odo giờ thực hiện bd"] || rawRecord["giờ thực hiện bd"] || rawRecord["số giờ thực hiện bd"]);
            const interval = this.parseNumber(rawRecord["định mức bảo dưỡng"] || rawRecord["định mức bd"] || rawRecord["kỳ bd"]);
            const nextHours = this.parseNumber(rawRecord["odo giờ bd kế tiếp"] || rawRecord["giờ bd kế tiếp"] || rawRecord["mốc bd tiếp"]);

            machinesToUpsert.push({
                code: code,
                name: rawRecord["tên thiết bị"] || rawRecord["tên ts"] || rawRecord["tên máy"] || `Máy ${code}`,
                model: rawRecord["model"],
                serial_number: rawRecord["biển số"] || rawRecord["biển ks"] || rawRecord["số khung"],
                project_name: (String(rawRecord["khối thi công"] || rawRecord["dự án"] || rawRecord["bộ phận quản lý"] || rawRecord["phòng/bộ phận quản lý"] || rawRecord["bộ phận"] || rawRecord["khối sử dụng tb"] || rawRecord["bch sử dụng"] || rawRecord["công trình"] || rawRecord["khối sử dụng"] || rawRecord["bộ phận sử dụng"] || "")).trim(),
                department: (String(rawRecord["bộ phận"] || rawRecord["phòng ban"] || "")).trim(), // ADDED

                // New Fields mapping based on the specific request
                current_hours: currentHours,
                current_km: currentKm,
                last_maintenance_hours: lastMaintHours,
                odo_gio_thuc_hien_bd: lastMaintHours,   // ADDED
                maintenance_interval: interval > 0 ? interval : 500,
                next_maintenance_hours: nextHours,
                odo_gio_bd_ke_tiep: nextHours,         // ADDED
                last_maintenance_date: this.parseDate(rawRecord["ngày thực hiện"] || rawRecord["ngày bd"] || rawRecord["ngày thực hiện bd"], dateFormat),

                supplier: rawRecord["ncc"] || rawRecord["nhà cung cấp"] || rawRecord["ncc thiết bị"],
                status: (rawRecord["tình trạng"] || 'active').toLowerCase().includes('hỏng') ? 'broken' : (rawRecord["tình trạng"] || 'active').toLowerCase().includes('bảo dưỡng') ? 'maintenance' : 'active',

                // Inherit existing field logic
                category: rawRecord["nhóm thiết bị"] || rawRecord["loại thiết bị"],
                type: rawRecord["chủng loại thiết bị"] || rawRecord["loại máy"],
                chassis_number: rawRecord["số khung"],
                engine_number: rawRecord["số máy"] || rawRecord["số máy"] || rawRecord["số động cơ"],
                owner: rawRecord["chủ sở hữu"] || rawRecord["bch sử dụng"],
                manufacturer: rawRecord["hãng sản xuất"] || rawRecord["nhãn hiệu"],
                contract_number: rawRecord["số hợp đồng"],
                purchase_date: this.parseDate(rawRecord["ngày ncc bàn giao"] || rawRecord["ngày mua"], dateFormat),
                updated_at: this.parseDate(rawRecord["ngày cập nhật"], dateFormat) // ADDED: Restore update date
            });
        }

        console.log(`Found ${machinesToUpsert.length} machines to upsert.`);
        result.total_rows += machinesToUpsert.length;

        let localSuccess = 0;
        let localFailed = 0;

        // Skip DB ops if Dry Run
        if (dryRun) {
            localSuccess = machinesToUpsert.length;
            result.success_rows += machinesToUpsert.length;
        } else {
            // Supabase Batch Upsert
            const CHUNK = 200; // Supabase batch limit
            for (let i = 0; i < machinesToUpsert.length; i += CHUNK) {
                const chunk = machinesToUpsert.slice(i, i + CHUNK);
                try {
                    const cleanedChunk = chunk.map(machine => {
                        const cleaned: Record<string, any> = {};
                        Object.entries(machine).forEach(([k, v]) => { 
                            if (v !== undefined && v !== null && v !== '') cleaned[k] = v; 
                        });
                        return cleaned;
                    });
                    
                    const { error } = await supabaseServer
                        .from('machines')
                        .upsert(cleanedChunk, { onConflict: 'code', ignoreDuplicates: false });
                        
                    if (error) throw error;
                    
                    result.success_rows += chunk.length;
                    localSuccess += chunk.length;
                } catch (err: any) {
                    console.error('Machines upsert error:', err);
                    result.failed_rows += chunk.length;
                    localFailed += chunk.length;
                    result.errors.push({ sheet: sheetName, row: i + headerRowIndex, message: `Lỗi lưu batch ${Math.floor(i / CHUNK) + 1}: ${err.message}` });
                }
            }
        }

        if (result.details) {
            result.details[sheetName] = {
                type: 'machines',
                total: machinesToUpsert.length,
                success: localSuccess,
                failed: localFailed
            };
        }

        result.imported_data?.push({
            sheet: sheetName,
            type: 'machines',
            data: machinesToUpsert
        });
    }

    // ==========================================
    // LOGIC IMPORT SỬA CHỮA
    // ==========================================
    private static async importRepairSheet(sheet: XLSX.WorkSheet, sheetName: string, result: ImportResult, dateFormat: string, dryRun: boolean = false) {
        console.log(`⚡ Processing REPAIR sheet: ${sheetName}`);

        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
        if (!data || data.length === 0) {
            console.warn(`Sheet ${sheetName} is empty.`);
            return;
        }

        // 1. Tìm Header Row
        let headerRowIndex = -1;
        // Quét 20 dòng đầu tiên để tìm
        for (let i = 0; i < Math.min(data.length, 20); i++) {
            const rowStr = JSON.stringify(data[i] || []).toLowerCase().normalize('NFC');
            // Validate header bắt buộc cho sheet sửa chữa
            if (rowStr.includes("tình trạng hỏng") || rowStr.includes("tên vt")) {
                headerRowIndex = i;
                break;
            }
        }

        if (headerRowIndex === -1) {
            console.error(`❌ Sheet ${sheetName}: Cannot find valid header row (Must contain 'Tình trạng hỏng' or 'Tên VT')`);
            result.errors.push({ sheet: sheetName, row: 0, message: "Không tìm thấy tiêu đề chuẩn (thiếu cột 'Tình trạng hỏng' hoặc 'Tên VT')" });
            return;
        }

        const headers = data[headerRowIndex];
        console.log(`Found header at row ${headerRowIndex}:`, headers);

        // 2. Đọc dữ liệu
        const rows = data.slice(headerRowIndex + 1);
        const repairRecords: any[] = [];
        const maintenanceRecords: any[] = [];

        console.log(`Reading ${rows.length} data rows...`);

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const rowNumber = headerRowIndex + i + 2;

            if (!row || row.length === 0) continue;

            // Map dữ liệu
            const rawRecord = this.mapRowToHeaders(headers, row);
            const maTs = this.extractMachineCode(rawRecord);

            // Bỏ qua dòng không có Mã TS
            if (!maTs) continue;

            // --- PHÂN LOẠI (CLASSIFICATION) ---
            const content = (rawRecord["nội dung sc/bđ"] || rawRecord["tình trạng hỏng"] || "").toLowerCase();
            const isMaintenance = content.includes("bảo dưỡng") || content.includes("bd "); // 'bd ' for abbreviation

            // --- XỬ LÝ DATE & VALIDATION ---
            // Ưu tiên các cột ngày hợp lý
            const rawDate = rawRecord["ngày nhận báo hỏng"] || rawRecord["ngày nhận bh"] || rawRecord["ngày báo hỏng"] || rawRecord["ngày nhận bảo hành"] || rawRecord["ngày thực hiện"] || rawRecord["ngày"];
            const validDate = this.parseDate(rawDate, dateFormat);

            // STOP: Nếu không có ngày -> Báo lỗi & Bỏ qua (Không import mù)
            if (!validDate) {
                // Log warning nhẹ nhàng để user biết dòng nào thiếu
                result.errors.push({
                    sheet: sheetName,
                    row: rowNumber,
                    message: `Bỏ qua: Thiếu ngày tháng (Mã TS: ${maTs})`
                });
                continue;
            }

            const commonData = {
                ma_ts: maTs,
                phong_quan_ly: rawRecord["phòng/bộ phận quản lý 1"] || rawRecord["phòng/bộ phận quản lý"] || rawRecord["khối sử dụng"] || rawRecord["bộ phận sử dụng"],
                gio_may: this.parseNumber(rawRecord["giờ máy"]),
                so_km: this.parseNumber(rawRecord["số km"]),
                noi_dung: rawRecord["nội dung sc/bd"] || rawRecord["nội dung sc/bđ"] || rawRecord["nội dung"],
                ghi_chu: rawRecord["ghi chú"] || rawRecord["notes"]
            };

            if (isMaintenance) {
                // -> ADD TO MAINTENANCE QUEUE
                maintenanceRecords.push({
                    ma_ts: commonData.ma_ts,
                    // Đối với BD từ sheet SC, ta map các cột tương ứng
                    ngay_bao_duong: validDate,
                    gio_may_bd: commonData.gio_may,
                    // Cố gắng parse mức bảo dưỡng từ nội dung hoặc cột riêng nếu có (ở sheet SC thường không có cột Mức BD riêng, nên để null hoặc parse từ text nếu cần)
                    muc_bao_duong: 0,
                    noi_dung: rawRecord["nội dung sc/bđ"] || rawRecord["tình trạng hỏng"] || rawRecord["nội dung"],
                    to_thuc_hien: rawRecord["tổ thực hiện"] || rawRecord["tổ sc"] || rawRecord["đơn vị thực hiện"],
                    ghi_chu: rawRecord["notes"] || rawRecord["ghi chú"]
                });
            } else {
                // -> ADD TO REPAIR QUEUE
                repairRecords.push({
                    ma_ts: commonData.ma_ts,
                    phong_quan_ly: commonData.phong_quan_ly,
                    ngay_nhan: validDate, // Primary Date
                    ngay_ra_xuong: this.parseDate(rawRecord["ngày ra xưởng"] || rawRecord["ngày ra xưởng"], dateFormat),
                    gio_may: commonData.gio_may,
                    so_km: commonData.so_km,
                    tinh_trang_hong: rawRecord["tình trạng hỏng"] || "",
                    nguyen_nhan: rawRecord["nguyên nhân "] || rawRecord["nguyên nhân"],
                    muc_do_hong: rawRecord["mức độ hỏng"],
                    ten_vat_tu: rawRecord["tên vt"] || rawRecord["tên vật tư"],
                    ma_vat_tu: rawRecord["mã vt"] || rawRecord["mã vật tư"],
                    noi_dung: commonData.noi_dung,
                    dvt: this.sanitizeUnit(rawRecord["đvt"] || rawRecord["dvt"]),
                    so_luong: this.parseNumber(rawRecord["sl"] || rawRecord["số lượng"]),
                    tra_cu: rawRecord["trả cũ"] || rawRecord["trả cũ"],
                    to_sua_chua: rawRecord["tổ sc"] || rawRecord["tổ sửa chữa"] || rawRecord["thợ sc/bd"]
                });
            }
        }

        console.log(`Classified: ${repairRecords.length} repairs, ${maintenanceRecords.length} maintenances.`);
        result.total_rows += (repairRecords.length + maintenanceRecords.length);

        const startSuccess = result.success_rows;
        const startFailed = result.failed_rows;

        if (dryRun) {
            result.success_rows += (repairRecords.length + maintenanceRecords.length);
        } else {
            // 3. Batch Insert
            if (repairRecords.length > 0) {
                await this.batchInsertRepairLogs(repairRecords, result);
            }
            if (maintenanceRecords.length > 0) {
                await this.batchInsertMaintenanceLogs(maintenanceRecords, result);
            }
        }

        if (result.details) {
            result.details[sheetName] = {
                type: 'repairs_mixed',
                total: repairRecords.length + maintenanceRecords.length,
                success: result.success_rows - startSuccess,
                failed: result.failed_rows - startFailed
            };
        }

        result.imported_data?.push({
            sheet: sheetName,
            type: 'repairs_mixed',
            data: [...repairRecords, ...maintenanceRecords]
        });
    }

    // ==========================================
    // LOGIC IMPORT BẢO DƯỠNG
    // ==========================================
    private static async importMaintenanceSheet(sheet: XLSX.WorkSheet, sheetName: string, result: ImportResult, dateFormat: string, dryRun: boolean = false) {
        console.log(`⚡ Processing MAINTENANCE sheet: ${sheetName}`);

        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
        if (!data || data.length === 0) return;

        // 1. Tìm Header Row
        // 1. Find Header
        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(data.length, 30); i++) {
            const row = data[i] || [];
            const rowStr = JSON.stringify(row).toLowerCase().normalize('NFC');
            // Validate header bắt buộc cho sheet bảo dưỡng - Nới lỏng từ khóa & Kiểm tra độ dài hàng
            if (row.length >= 3 && (
                rowStr.includes("giờ máy bd") ||
                rowStr.includes("số odo giờ") ||
                rowStr.includes("mức bảo dưỡng") ||
                rowStr.includes("cấp bảo dưỡng") ||
                rowStr.includes("mốc bd") ||
                rowStr.includes("kỳ bd") ||
                rowStr.includes("ngày bd") ||
                rowStr.includes("ngày bảo dưỡng") ||
                rowStr.includes("chi tiết bảo dưỡng") ||
                rowStr.includes("nội dung bảo dưỡng")
            )) {
                headerRowIndex = i;
                break;
            }
        }

        if (headerRowIndex === -1) {
            console.error(`❌ Sheet ${sheetName}: Cannot find valid header`);
            result.errors.push({ sheet: sheetName, row: 0, message: "Không tìm thấy tiêu đề chuẩn Bảo dưỡng (Cần có cột 'Mã TS', 'Ngày BD' hoặc 'Mức bảo dưỡng')" });
            return;
        }

        const headers = data[headerRowIndex];
        console.log(`Found maintenance header at row ${headerRowIndex}:`, headers);

        // 2. Đọc dữ liệu & Nhóm (Grouping)
        const rows = data.slice(headerRowIndex + 1);
        const groupedMap = new Map<string, any>();

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const rowNumber = headerRowIndex + i + 2;

            if (!row || row.length === 0) continue;

            const rawRecord = this.mapRowToHeaders(headers, row);
            const maTs = this.extractMachineCode(rawRecord);

            if (!maTs || maTs.toLowerCase() === 'stt') continue;

            let validDate = this.parseDate(
                rawRecord["ngày bảo dưỡng"] ||
                rawRecord["ngày bd"] ||
                rawRecord["ngày thực hiện"] ||
                rawRecord["ngày"] ||
                rawRecord["date"],
                dateFormat
            );

            // Fallback: If no date found in row, try to find in filename or use today
            if (!validDate) {
                // Try to find a date in the sheet name or just use a generic one for the year
                const yearMatch = sheetName.match(/20\d{2}/);
                if (yearMatch) {
                    validDate = `${yearMatch[0]}-01-01`; // Start of year
                } else {
                    validDate = new Date().toISOString().split('T')[0]; // Today
                }
            }

            let odo = this.parseNumber(
                rawRecord["giờ máy bd"] ||
                rawRecord["số odo giờ"] ||
                rawRecord["giờ máy"] ||
                rawRecord["số giờ"] ||
                rawRecord["giờ hoạt động"] ||
                rawRecord["hours"] ||
                rawRecord["lần trước đã bảo dưỡng"] ||
                rawRecord["lần trước bảo dưỡng"] ||
                rawRecord["lần trước"] ||
                rawRecord["mốc bảo dưỡng"] ||
                rawRecord["mốc bd"] ||
                rawRecord["cấp bảo dưỡng"] ||
                rawRecord["cấp bd"] ||
                rawRecord["kỳ bd"] ||
                rawRecord["lần bd"]
            );

            let level = this.parseNumber(
                rawRecord["mức bảo dưỡng"] ||
                rawRecord["cấp bảo dưỡng"] ||
                rawRecord["cấp bd"] ||
                rawRecord["kỳ bd"] ||
                rawRecord["level"] ||
                rawRecord["lần trước đã bảo dưỡng"] ||
                rawRecord["mốc bảo dưỡng"] ||
                rawRecord["mốc bd"]
            );

            // Mutual fallback: if one is empty, use the other
            if (odo === 0 && level > 0) odo = level;
            if (level === 0 && odo > 0) level = odo;

            // Grouping key: MaTS + Date + ODO
            const key = `${maTs}_${validDate}_${odo}`;

            const maVt = String(rawRecord["mã vật tư"] || rawRecord["mã vt"] || "").trim();
            const tenVt = String(
                rawRecord["nhóm vt"] ||
                rawRecord["vật tư"] ||
                rawRecord["tên vật tư"] ||
                rawRecord["nội dung bảo dưỡng"] ||
                rawRecord["nội dung"] ||
                rawRecord["hạng mục bd"] ||
                rawRecord["hạng mục"] ||
                rawRecord["lọc nhiên liệu "] ||
                ""
            ).trim();
            const sl = rawRecord["số lượng"] || rawRecord["sl"] || rawRecord["qty"] || "";
            const dvt = String(rawRecord["đơn vị tính"] || rawRecord["dvt"] || rawRecord["unit"] || "").trim();

            const detailLine = `- ${maVt}${maVt && tenVt ? ' - ' : ''}${tenVt}${sl ? ` - SL: ${sl} ${dvt}` : ''}`.trim();
            const driverNote = rawRecord["vận hành / lái xe"] ? `Lái xe: ${rawRecord["vận hành / lái xe"]}` : "";

            if (groupedMap.has(key)) {
                const existing = groupedMap.get(key);
                if (detailLine && !existing.details.includes(detailLine)) {
                    existing.details.push(detailLine);
                }
                if (driverNote && !existing.drivers.includes(driverNote)) {
                    existing.drivers.push(driverNote);
                }
            } else {
                groupedMap.set(key, {
                    ma_ts: maTs,
                    ngay_bao_duong: validDate,
                    gio_may_bd: odo,
                    muc_bao_duong: level,
                    details: detailLine ? [detailLine] : [],
                    drivers: driverNote ? [driverNote] : [],
                    to_thuc_hien: rawRecord["thợ bảo dưỡng"] || rawRecord["tổ thực hiện"] || rawRecord["đơn vị thực hiện"] || rawRecord["tổ bd"] || rawRecord["tổ sc"] || rawRecord["performer"],
                    so_km_bd: this.parseNumber(rawRecord["số odo km"] || rawRecord["số km"] || rawRecord["odo km"] || rawRecord["km"])
                });
            }
        }

        const recordsToInsert = Array.from(groupedMap.values()).map(r => ({
            ...r,
            // NỘI DUNG CÔNG VIỆC: Mẫu chuẩn Vincons
            noi_dung: [`Bảo dưỡng ${r.muc_bao_duong || 0}h`, ...r.details].join('\n'),
            // PHÂN LOẠI: Mốc + Thợ + Lái xe (nếu cần)
            ghi_chu: `Mốc BD: ${r.muc_bao_duong || 0}h` +
                (r.to_thuc_hien ? ` | Thợ: ${r.to_thuc_hien}` : '') +
                (r.drivers && r.drivers.length > 0 ? ` | ${r.drivers.join(', ')}` : ''),
            maintenance_level_str: (r.muc_bao_duong && r.muc_bao_duong !== 0) ? String(r.muc_bao_duong) : 'Bảo dưỡng'
        }));

        console.log(`Found ${recordsToInsert.length} valid maintenance records to insert.`);
        result.total_rows += recordsToInsert.length;

        const startSuccess = result.success_rows;
        const startFailed = result.failed_rows;

        if (dryRun) {
            result.success_rows += recordsToInsert.length;
        } else {
            // 3. Batch Insert
            await this.batchInsertMaintenanceLogs(recordsToInsert, result);
        }

        if (result.details) {
            result.details[sheetName] = {
                type: 'maintenance',
                total: recordsToInsert.length,
                success: result.success_rows - startSuccess,
                failed: result.failed_rows - startFailed
            };
        }

        result.imported_data?.push({
            sheet: sheetName,
            type: 'maintenance',
            data: recordsToInsert
        });
    }

    // ==========================================
    // HELPERS & BATCHING
    // ==========================================
    private static mapRowToHeaders(headers: any[], row: any[]) {
        const record: any = {};
        headers.forEach((header, index) => {
            if (header !== undefined && header !== null) {
                // Normalize header key to lowercase and NFC for case-insensitive and accent-robust matching
                const key = String(header).trim().toLowerCase().normalize('NFC');
                record[key] = row[index];
            }
        });
        return record;
    }

    private static extractMachineCode(rawRecord: any): string {
        const candidates = [
            "mã ts",
            "mã tài sản",
            "mã quản lý",
            "mã thiết bị",
            "mã tb",
            "mã máy",
            "mã xe",
            "mã",
            "machine_code",
            "machine code",
            "code"
        ];
        
        for (const candidate of candidates) {
            const val = rawRecord[candidate];
            if (val !== undefined && val !== null) {
                const cleaned = String(val).trim().toUpperCase();
                if (cleaned && cleaned.toLowerCase() !== 'stt') {
                    return cleaned;
                }
            }
        }
        return "";
    }

    private static parseDate(val: any, dateFormat: string = 'DDMMYYYY') {
        if (!val) return null;

        // 1. If it's already a Date object
        if (val instanceof Date) {
            // Adjust timezone offset to prevent day shift
            const date = new Date(val.getTime() - (val.getTimezoneOffset() * 60000));
            return date.toISOString().split('T')[0];
        }

        // 2. If it's a string, try to parse robustly
        if (typeof val === 'string') {
            const str = val.trim();
            if (!str) return null;

            // Handle date string with regex based on format
            // Regex matches: 1-2 digits / 1-2 digits / 4 digits
            const regex = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/;
            const match = str.match(regex);

            if (match) {
                let day, month;
                if (dateFormat === 'MMDDYYYY') {
                    // MM/DD/YYYY
                    month = parseInt(match[1], 10);
                    day = parseInt(match[2], 10);
                } else {
                    // Default: DD/MM/YYYY
                    day = parseInt(match[1], 10);
                    month = parseInt(match[2], 10);
                }
                const year = parseInt(match[3], 10);
                // Return YYYY-MM-DD
                return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            }

            // Try standard Date parse (YYYY-MM-DD, etc.)
            const d = new Date(str);
            if (!isNaN(d.getTime())) {
                return d.toISOString().split('T')[0];
            }
        }

        return null;
    }

    private static parseNumber(val: any) {
        if (val === undefined || val === null || val === "" || String(val).trim() === "-") return 0;
        
        // 1. Skip native Date objects
        if (val instanceof Date) return 0;

        const strVal = String(val).trim();

        // 2. Skip date-like strings containing slashes, dashes, or colons (unless it is a pure number)
        if (strVal.includes('/') || strVal.includes('-') || strVal.includes(':')) {
            if (!/^\d+$/.test(strVal) && !/^\d+\.\d+$/.test(strVal)) {
                return 0;
            }
        }

        const num = Number(val);
        if (isNaN(num)) return 0;

        // 3. Skip giant numbers representing timestamps (e.g., milliseconds 1.77e12).
        // A standard hour meter or ODO mileage never exceeds 10,000,000 (10 million), 
        // while Unix timestamps are always > 1,000,000,000 (1 billion in seconds) or > 1,000,000,000,000 (1 trillion in ms).
        if (num > 10000000) return 0;

        return num;
    }

    private static sanitizeUnit(val: any): string {
        if (!val) return "";
        const s = String(val).trim();
        // Rule: Units are usually short. If it contains "Tổ" or is longer than 15 chars, 
        // it's likely a misaligned column (like repair team)
        if (s.toLowerCase().includes("tổ") || s.length > 15) return "";
        return s;
    }

    private static async batchInsertRepairLogs(records: any[], result: ImportResult) {
        if (records.length === 0) return;

        // 1. Get Unique Machines to Upsert (Sanitized)
        const uniqueMachines = Array.from(new Map(records.map(r => {
            const machine: any = { code: r.ma_ts };
            if (r.phong_quan_ly) machine.description = r.phong_quan_ly; // Map Phong/Bo Phan to description or similar?
            return [r.ma_ts, machine];
        })).values());

        // Upsert Machines
        const { error: machineError } = await supabaseServer
            .from('machines')
            .upsert(uniqueMachines, { onConflict: 'code', ignoreDuplicates: true }); // Only ensure they exist, don't overwrite blindly

        if (machineError) {
            console.error('Machine upsert error:', machineError);
            result.errors.push({ sheet: 'System', row: 0, message: `Lỗi cập nhật danh sách thiết bị: ${machineError.message}` });
            return;
        }

        // 2. Get Machine IDs
        const { data: machineData } = await supabaseServer
            .from('machines')
            .select('id, code')
            .in('code', uniqueMachines.map(m => m.code));

        const machineMap = new Map(machineData?.map(m => [m.code, m.id]) || []);

        // 3. Map to DB Schema (repair_history) - Keep for legacy support
        const dbRecords = records.map(r => {
            const machineId = machineMap.get(r.ma_ts);
            if (!machineId) return null;
            return {
                machine_id: machineId,
                machine_code: r.ma_ts,
                date: r.ngay_nhan,
                completed_date: r.ngay_ra_xuong,
                hours_at_repair: r.gio_may,
                km_at_repair: r.so_km,
                issue: r.tinh_trang_hong, // Primary issue
                cause: r.nguyen_nhan,
                severity: r.muc_do_hong,
                spare_part_name: r.ten_vat_tu,
                spare_part_code: r.ma_vat_tu,
                description: r.noi_dung, // Additional content
                unit: r.dvt,
                quantity: r.so_luong,
                old_part_returned: r.tra_cu,
                repair_team: r.to_sua_chua,
                source: 'excel_import'
            };
        }).filter(r => r !== null);

        // Batch Insert Legacy Records (Chunk size 1000)
        const insertPromises = [];
        for (let i = 0; i < dbRecords.length; i += 1000) {
            const batch = dbRecords.slice(i, i + 1000);
            const batchIndex = Math.floor(i / 1000) + 1;
            insertPromises.push(
                supabaseServer
                    .from('repair_history')
                    .insert(batch)
                    .then(({ error }) => {
                        if (error) {
                            console.error(`Repair log insert error (batch ${batchIndex}):`, error);
                            result.failed_rows += batch.length;
                            result.errors.push({ 
                                sheet: 'Chi tiết sửa chữa', 
                                row: 0, 
                                message: `Lỗi lưu vào lịch sử sửa chữa cũ batch ${batchIndex}: ${error.message}` 
                            });
                        } else {
                            result.success_rows += batch.length;
                        }
                    })
            );
        }
        await Promise.all(insertPromises);

        // 4. Group & Insert into New Unified Tables (repair_tickets, repair_ticket_items, material_tickets, material_ticket_items)
        try {
            const groupedTickets = new Map<string, any>();
            
            for (const r of records) {
                const machineId = machineMap.get(r.ma_ts);
                if (!machineId) continue;
                
                const entryTime = r.ngay_nhan;
                const completionTime = r.ngay_ra_xuong || null;
                const odoHours = r.gio_may || 0;
                const odoKm = r.so_km || 0;
                const desc = r.noi_dung || r.tinh_trang_hong || "Sửa chữa thiết bị";
                const team = r.to_sua_chua || null;
                
                // Key to group rows belonging to the same ticket
                const key = `${machineId}_${entryTime}_${odoHours}_${desc.slice(0, 100)}`;
                
                if (!groupedTickets.has(key)) {
                    groupedTickets.set(key, {
                        machine_id: machineId,
                        machine_code: r.ma_ts,
                        entry_time: entryTime,
                        completion_time: completionTime,
                        odo_hours: odoHours,
                        odo_km: odoKm,
                        description: desc,
                        repair_team: team,
                        items: [],
                        materials: []
                    });
                }
                
                const entry = groupedTickets.get(key);
                
                // Add repair ticket item details
                const requestContent = r.tinh_trang_hong || "Sửa chữa";
                const technicalSolution = r.noi_dung || r.nguyen_nhan || "";
                const requestNotes = r.ghi_chu || r.muc_do_hong || "";
                
                const itemExists = entry.items.some((it: any) => 
                    it.request_content === requestContent && 
                    it.technical_solution === technicalSolution
                );
                if (!itemExists) {
                    entry.items.push({
                        request_content: requestContent,
                        technical_solution: technicalSolution,
                        request_notes: requestNotes
                    });
                }
                
                // Add material details (if spare parts exist in this row)
                if (r.ten_vat_tu) {
                    const matExists = entry.materials.some((m: any) => 
                        m.material_name === r.ten_vat_tu && 
                        m.material_code === (r.ma_vat_tu || "")
                    );
                    if (!matExists) {
                        entry.materials.push({
                            material_name: r.ten_vat_tu,
                            material_code: r.ma_vat_tu || "",
                            unit: r.dvt || "Cái",
                            quantity_requested: r.so_luong || 1,
                            quantity_issued: r.so_luong || 1,
                            notes: r.tra_cu ? `Trả cũ: ${r.tra_cu}` : ""
                        });
                    }
                }
            }

            // Deduplicate: Fetch existing tickets in repair_tickets to avoid duplicate rows on re-import
            const uniqueMachineIds = [...new Set(Array.from(machineMap.values()))];
            const { data: existingTickets } = await supabaseServer
                .from('repair_tickets')
                .select('id, machine_id, entry_time, odo_hours, description')
                .in('machine_id', uniqueMachineIds);
                
            const existingSet = new Set<string>();
            if (existingTickets) {
                existingTickets.forEach((t: any) => {
                    const datePart = t.entry_time ? String(t.entry_time).split('T')[0] : '';
                    const odo = Number(t.odo_hours) || 0;
                    const desc = t.description || '';
                    const k = `${t.machine_id}_${datePart}_${odo}_${desc.slice(0, 100)}`;
                    existingSet.add(k);
                });
            }

            const entriesToInsert: any[] = [];
            for (const entry of groupedTickets.values()) {
                const checkKey = `${entry.machine_id}_${entry.entry_time}_${entry.odo_hours}_${entry.description.slice(0, 100)}`;
                if (existingSet.has(checkKey)) {
                    console.log(`Skipping duplicate repair ticket for machine ${entry.machine_code} on ${entry.entry_time}`);
                    continue;
                }
                entriesToInsert.push(entry);
            }

            if (entriesToInsert.length > 0) {
                console.log(`Inserting ${entriesToInsert.length} new repair tickets...`);
                
                // Formulate ticket payloads
                const ticketPayloads = entriesToInsert.map(entry => {
                    const randStr = Math.random().toString(36).substring(2, 8).toUpperCase();
                    const ticketNum = `SC-IMP-${randStr}`;
                    
                    return {
                        ticket_number: ticketNum,
                        machine_id: entry.machine_id,
                        entry_time: entry.entry_time ? new Date(entry.entry_time).toISOString() : new Date().toISOString(),
                        completion_time: entry.completion_time ? new Date(entry.completion_time).toISOString() : null,
                        odo_hours: entry.odo_hours,
                        odo_km: entry.odo_km,
                        description: entry.description,
                        repair_team: entry.repair_team,
                        status: 'completed', // Imported repair logs are completed
                        type: 'repair'
                    };
                });
                
                const { data: insertedRows, error: insertErr } = await supabaseServer
                    .from('repair_tickets')
                    .insert(ticketPayloads)
                    .select('*');
                    
                if (insertErr) {
                    console.error("Error inserting repair_tickets in batch:", insertErr);
                    result.errors.push({ sheet: 'Chi tiết sửa chữa', row: 0, message: `Lỗi tạo phiếu sửa chữa: ${insertErr.message}` });
                } else if (insertedRows) {
                    const itemsToInsert: any[] = [];
                    const matTicketsToInsert: any[] = [];
                    const matItemsMap = new Map<string, any[]>();
                    
                    insertedRows.forEach((row: any, idx: number) => {
                        const originalEntry = entriesToInsert[idx];
                        if (!originalEntry) return;
                        
                        // 1. Repair Ticket Items
                        originalEntry.items.forEach((it: any, itemIdx: number) => {
                            itemsToInsert.push({
                                ticket_id: row.id,
                                item_order: itemIdx + 1,
                                request_content: it.request_content,
                                technical_solution: it.technical_solution,
                                request_notes: it.request_notes
                            });
                        });
                        
                        // 2. Material Tickets & Items
                        if (originalEntry.materials.length > 0) {
                            const matTicketId = crypto.randomUUID();
                            const randMat = Math.random().toString(36).substring(2, 8).toUpperCase();
                            const ticketCode = `VT-IMP-${randMat}`;
                            
                            matTicketsToInsert.push({
                                id: matTicketId,
                                repair_ticket_id: row.id,
                                ticket_code: ticketCode,
                                receiver_name: originalEntry.repair_team || "Tổ sửa chữa",
                                export_reason: `Xuất vật tư cho phiếu SC #${row.ticket_number}`,
                                status: 'approved',
                                created_at: row.entry_time
                            });
                            
                            const items = originalEntry.materials.map((mat: any, matIdx: number) => ({
                                material_ticket_id: matTicketId,
                                item_order: matIdx + 1,
                                material_name: mat.material_name,
                                material_code: mat.material_code,
                                unit: mat.unit,
                                quantity_requested: mat.quantity_requested,
                                quantity_issued: mat.quantity_issued,
                                notes: mat.notes
                            }));
                            
                            matItemsMap.set(matTicketId, items);
                        }
                    });
                    
                    // Insert all repair ticket items in batch
                    if (itemsToInsert.length > 0) {
                        const { error: itemsErr } = await supabaseServer
                            .from('repair_ticket_items')
                            .insert(itemsToInsert);
                        if (itemsErr) console.error("Error inserting repair_ticket_items:", itemsErr);
                    }
                    
                    // Insert all material tickets in batch
                    if (matTicketsToInsert.length > 0) {
                        const { error: matErr } = await supabaseServer
                            .from('material_tickets')
                            .insert(matTicketsToInsert);
                            
                        if (matErr) {
                            console.error("Error inserting material_tickets:", matErr);
                        } else {
                            // Insert all material ticket items in batch
                            const allMatItems = Array.from(matItemsMap.values()).flat();
                            if (allMatItems.length > 0) {
                                const { error: matItemsErr } = await supabaseServer
                                    .from('material_ticket_items')
                                    .insert(allMatItems);
                                if (matItemsErr) console.error("Error inserting material_ticket_items:", matItemsErr);
                            }
                        }
                    }
                }
            }
        } catch (err: any) {
            console.error("Unexpected error in unified repair ticket batch insert:", err);
            result.errors.push({ sheet: 'Chi tiết sửa chữa', row: 0, message: `Lỗi đồng bộ vào phiếu sửa chữa: ${err.message}` });
        }
    }


    private static async batchInsertMaintenanceLogs(records: any[], result: ImportResult) {
        if (records.length === 0) return;

        console.log(`[Audit] Inside batchInsertMaintenanceLogs:
          - Input records count: ${records.length}
          - Sample record keys: ${Object.keys(records[0] || {})}`);

        // 1. Get Unique Machines (Using Map)
        const uniqueMachines = Array.from(new Map(records.map(r => {
            const machine: any = { code: r.ma_ts };
            return [r.ma_ts, machine];
        })).values());

        console.log(`[Audit] Unique machine codes to verify/upsert: ${uniqueMachines.map(m => m.code).join(', ')}`);

        // Upsert Machines
        const { error: machineError } = await supabaseServer
            .from('machines')
            .upsert(uniqueMachines, { onConflict: 'code', ignoreDuplicates: true });

        if (machineError) {
            console.error('[Audit] Machine upsert error:', machineError);
            result.errors.push({ sheet: 'System', row: 0, message: `Lỗi cập nhật danh sách thiết bị: ${machineError.message}` });
            return;
        }

        // 2. Get Machine IDs
        const { data: machineData, error: fetchErr } = await supabaseServer
            .from('machines')
            .select('id, code')
            .in('code', uniqueMachines.map(m => m.code));

        if (fetchErr) {
            console.error('[Audit] Error fetching machines:', fetchErr);
            result.errors.push({ sheet: 'System', row: 0, message: `Lỗi lấy thông tin thiết bị: ${fetchErr.message}` });
            return;
        }

        console.log(`[Audit] Fetched machine rows from DB: ${machineData?.length || 0} rows`);

        const machineMap = new Map(machineData?.map(m => [m.code, m.id]) || []);
        console.log(`[Audit] Machine Map size: ${machineMap.size}. Codes found: ${Array.from(machineMap.keys()).join(', ')}`);

        const unmapped = records.filter(r => !machineMap.has(r.ma_ts));
        if (unmapped.length > 0) {
            console.warn(`[Audit] WARNING: The following ${unmapped.length} records could not be mapped to a machine in the DB (skipped):`, 
                unmapped.map(u => u.ma_ts).join(', '));
            unmapped.forEach(u => {
                result.errors.push({ 
                    sheet: 'Chi tiết bảo dưỡng', 
                    row: 0, 
                    message: `Bỏ qua: Không tìm thấy thiết bị mã "${u.ma_ts}" trong hệ thống.` 
                });
            });
        }

        const dbRecords = records.map(r => {
            const machineId = machineMap.get(r.ma_ts);
            if (!machineId) return null;
            return {
                machine_id: machineId, // Added FK
                machine_code: r.ma_ts,
                date: r.ngay_bao_duong,
                hours_at_maintenance: r.gio_may_bd,
                km_at_maintenance: r.so_km_bd,
                maintenance_level: (r.muc_bao_duong && r.muc_bao_duong !== 0) ? String(r.muc_bao_duong) : 'Bảo dưỡng',
                task_name: r.noi_dung,
                performer: r.to_thuc_hien,
                notes: r.ghi_chu
            };
        }).filter(r => r !== null);

        console.log(`[Audit] Ready to insert ${dbRecords.length} records into 'maintenance_history' table.`);

        const insertPromises = [];
        for (let i = 0; i < dbRecords.length; i += 1000) {
            const batch = dbRecords.slice(i, i + 1000);
            const batchIndex = Math.floor(i / 1000) + 1;
            insertPromises.push(
                supabaseServer
                    .from('maintenance_history')
                    .insert(batch)
                    .then(({ error }) => {
                        if (error) {
                            console.error(`[Audit] ERROR inserting batch ${batchIndex}:`, error);
                            result.failed_rows += batch.length;
                            result.errors.push({ 
                                sheet: 'Chi tiết bảo dưỡng', 
                                row: 0, 
                                message: `Lỗi lưu batch ${batchIndex}: ${error.message}` 
                            });
                        } else {
                            console.log(`[Audit] SUCCESS inserting batch ${batchIndex} (${batch.length} rows)`);
                            result.success_rows += batch.length;
                        }
                    })
            );
        }
        await Promise.all(insertPromises);

        // Count verification
        try {
            const { count, error: countError } = await supabaseServer
                .from('maintenance_history')
                .select('*', { count: 'exact', head: true });
            
            console.log(`[Audit] DB Count Verification: Total rows in 'maintenance_history' after batch insert: ${count} (Error: ${countError ? countError.message : 'None'})`);
        } catch (verifErr: any) {
            console.error('[Audit] Count verification query threw exception:', verifErr.message);
        }
    }

    // ==========================================
    // LOGIC IMPORT NHẬT TRÌNH
    // ==========================================
    private static async importDailyLogSheet(sheet: XLSX.WorkSheet, sheetName: string, result: ImportResult, dateFormat: string) {
        console.log(`⚡ Processing DAILY LOGS sheet: ${sheetName}`);

        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
        if (!data || data.length === 0) return;

        // 1. Find Header
        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(data.length, 20); i++) {
            const rowStr = JSON.stringify(data[i] || []).toLowerCase().normalize('NFC');
            if (rowStr.includes("giờ hoạt động") || rowStr.includes("nhiên liệu") || (rowStr.includes("ngày") && (rowStr.includes("mã ts") || rowStr.includes("mã thiết bị")))) {
                headerRowIndex = i;
                break;
            }
        }

        if (headerRowIndex === -1) {
            console.error(`❌ Sheet ${sheetName}: Cannot find valid header`);
            result.errors.push({ sheet: sheetName, row: 0, message: "Không tìm thấy tiêu đề chuẩn Nhật trình" });
            return;
        }

        const headers = data[headerRowIndex];
        const rows = data.slice(headerRowIndex + 1);
        const logsToInsert: any[] = [];
        let localSuccess = 0;
        let localFailed = 0;

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length === 0) continue;

            const rawRecord = this.mapRowToHeaders(headers, row);
            const maTs = String(rawRecord["mã ts"] || rawRecord["mã thiết bị"] || rawRecord["mã tb"] || "").trim();

            if (!maTs) continue;

            const validDate = this.parseDate(rawRecord["ngày"] || rawRecord["date"], dateFormat);
            if (!validDate) continue;

            logsToInsert.push({
                machine_code: maTs,
                date: validDate,
                hours_added: this.parseNumber(rawRecord["giờ hoạt động"] || rawRecord["số giờ"] || rawRecord["giờ máy"] || rawRecord["hours"]),
                fuel_consumed: this.parseNumber(rawRecord["nhiên liệu"] || rawRecord["dầu"] || rawRecord["fuel"]),
                odo_km: this.parseNumber(rawRecord["số km"] || rawRecord["odo"]),
                note: rawRecord["ghi chú"] || rawRecord["note"]
            });
        }

        // Batch Insert Logic
        // Need to resolve machine IDs
        const uniqueCodes = [...new Set(logsToInsert.map(l => l.machine_code))];
        const { data: machines } = await supabaseServer
            .from('machines')
            .select('id, code')
            .in('code', uniqueCodes);

        const machineMap = new Map(machines?.map(m => [m.code, m.id]) || []);

        const dbLogs = logsToInsert.map(l => {
            const mId = machineMap.get(l.machine_code);
            if (!mId) return null;
            return {
                machine_id: mId,
                machine_code: l.machine_code,
                date: l.date,
                hours_added: l.hours_added,
                fuel_consumed: l.fuel_consumed,
                odo_km: l.odo_km,
                note: l.note
            };
        }).filter(l => l !== null);

        for (let i = 0; i < dbLogs.length; i += 200) {
            const batch = dbLogs.slice(i, i + 200);
            const { error } = await supabaseServer
                .from('daily_logs')
                .upsert(batch, { onConflict: 'machine_id,date' });

            if (error) {
                console.error('Daily log upsert error:', error);
                result.failed_rows += batch.length;
                result.errors.push({ sheet: sheetName, row: 0, message: `Lỗi lưu log batch: ${error.message}` });
                localFailed += batch.length;
            } else {
                result.success_rows += batch.length;
                localSuccess += batch.length;
            }
        }

        if (result.details) {
            result.details[sheetName] = {
                type: 'daily_logs',
                total: logsToInsert.length,
                success: localSuccess,
                failed: localFailed
            };
        }

        result.imported_data?.push({
            sheet: sheetName,
            type: 'daily_logs',
            data: logsToInsert
        });
    }

    // ==========================================
    // ==========================================
    // 5. IMPORT PARTS (PHỤ TÙNG)
    // ==========================================
    private static async importPartsSheet(sheet: XLSX.WorkSheet, sheetName: string, result: ImportResult) {
        console.log(`⚡ Processing PARTS sheet: ${sheetName}`);
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
        if (!data || data.length < 2) return;

        // 1. Detect Header
        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(data.length, 20); i++) {
            const rowStr = JSON.stringify(data[i]).toLowerCase().normalize('NFC');
            if ((rowStr.includes('mã') || rowStr.includes('part')) && (rowStr.includes('tên') || rowStr.includes('name'))) {
                headerRowIndex = i;
                break;
            }
        }

        if (headerRowIndex === -1) {
            result.errors.push({ sheet: sheetName, row: 0, message: "Không tìm thấy tiêu đề chuẩn (cần có 'Mã phụ tùng' và 'Tên phụ tùng')" });
            return;
        }

        const headers = data[headerRowIndex].map(h => String(h || '').toLowerCase().trim());
        const rows = data.slice(headerRowIndex + 1);
        const partsToUpsert: any[] = [];
        let localSuccess = 0;
        let localFailed = 0;

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length === 0) continue;

            // Simple map based on index
            const record: any = {};
            let hasIdentity = false;

            headers.forEach((h, idx) => {
                const val = row[idx];
                if (val === undefined || val === null) return;
                const cellText = String(val).trim();

                if (['mã phụ tùng', 'mã vt', 'part_number', 'part number', 'code', 'mã', 'part no'].some(k => h.includes(k))) {
                    record.part_number = cellText;
                    hasIdentity = !!cellText;
                }
                else if (['tên phụ tùng', 'tên vt', 'name', 'tên', 'mô tả'].some(k => h.includes(k))) {
                    record.name = cellText;
                }
                else if (['td thay thế', 'tương đương', 'equivalents', 'equivalent', 'alt', 'mã tương đương', 'mã oem'].some(k => h.includes(k))) {
                    record.equivalents = cellText;
                }
                else if (['tồn', 'tồn kho', 'stock', 'qty', 'số lượng', 'sl'].some(k => h === k || h.includes(k))) {
                    record.stock = parseFloat(cellText) || 0;
                }
                else if (['đvt', 'đơn vị', 'unit', 'uom'].some(k => h.includes(k))) {
                    record.unit = cellText;
                }
                else if (['loại', 'nhóm', 'category', 'danh mục', 'type'].some(k => h.includes(k))) {
                    record.category = cellText;
                }
                else if (['vị trí', 'kho', 'location', 'bin', 'kệ', 'vị trí kho'].some(k => h.includes(k))) {
                    record.location = cellText;
                }
                else if (['min', 'tối thiểu', 'min stock', 'định mức'].some(k => h.includes(k))) {
                    record.min_stock = parseFloat(cellText) || 0;
                }
                else if (['giá nhập', 'giá', 'price', 'đơn giá'].some(k => h.includes(k))) {
                    record.price = parseFloat(cellText) || 0;
                }
                else if (['nhà cung cấp', 'ncc', 'supplier'].some(k => h.includes(k))) {
                    record.supplier = cellText;
                }
                else if (['quy cách', 'thông số', 'spec', 'specification'].some(k => h.includes(k))) {
                    record.specification = cellText;
                }
            });

            if (hasIdentity) {
                partsToUpsert.push(record);
            }
        }

        console.log(`Found ${partsToUpsert.length} parts to upsert.`);
        result.total_rows += partsToUpsert.length;

        // Batch Upsert
        for (let i = 0; i < partsToUpsert.length; i += 100) {
            const batch = partsToUpsert.slice(i, i + 100);
            
            // 1. Upsert to 'parts' (OEM Lookup Index)
            const { error: partsError } = await supabaseServer
                .from('parts')
                .upsert(batch, { onConflict: 'part_number' });

            // 2. Upsert to 'warehouse_materials' (Active WMS Stock)
            const materialsBatch = batch.map(p => ({
                code: p.part_number,
                name: p.name,
                unit: p.unit || 'Cái',
                price: p.price || 0,
                stock: p.stock || 0,
                stock_vincons: p.stock || 0,
                current_stock: p.stock || 0,
                min_stock: p.min_stock || 0,
                location: p.location || '',
                category: p.category || 'Phụ tùng',
                supplier: p.supplier || '',
                oem_code: p.equivalents || ''
            }));

            const { error: wmsError } = await supabaseServer
                .from('warehouse_materials')
                .upsert(materialsBatch, { onConflict: 'code' });

            if (partsError || wmsError) {
                const combinedMsg = [partsError?.message, wmsError?.message].filter(Boolean).join(' | ');
                console.error('Parts upsert error:', combinedMsg);
                result.failed_rows += batch.length;
                localFailed += batch.length;
                result.errors.push({ sheet: sheetName, row: 0, message: `Lỗi lưu batch phụ tùng: ${combinedMsg}` });
            } else {
                result.success_rows += batch.length;
                localSuccess += batch.length;
            }
        }

        if (result.details) {
            result.details[sheetName] = {
                type: 'parts',
                total: partsToUpsert.length,
                success: localSuccess,
                failed: localFailed
            };
        }

        result.imported_data?.push({
            sheet: sheetName,
            type: 'parts',
            data: partsToUpsert
        });
    }

    // ==========================================
    // 6. IMPORT ERROR CODES (MÃ LỖI)
    // ==========================================
    private static async importErrorCodesSheet(sheet: XLSX.WorkSheet, sheetName: string, result: ImportResult) {
        console.log(`⚡ Processing ERROR CODES sheet: ${sheetName}`);
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
        if (!data || data.length < 2) return;

        // 1. Detect Header
        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(data.length, 20); i++) {
            const rowStr = JSON.stringify(data[i]).toLowerCase().normalize('NFC');
            if (rowStr.includes('mã lỗi') || (rowStr.includes('code') && rowStr.includes('description'))) {
                headerRowIndex = i;
                break;
            }
        }

        if (headerRowIndex === -1) {
            result.errors.push({ sheet: sheetName, row: 0, message: "Không tìm thấy tiêu đề chuẩn (cần có 'Mã lỗi')" });
            return;
        }

        const headers = data[headerRowIndex].map(h => String(h || '').toLowerCase().trim());
        const rows = data.slice(headerRowIndex + 1);
        const errorsToUpsert: any[] = [];
        let localSuccess = 0;
        let localFailed = 0;

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length === 0) continue;

            const record: any = {};
            let hasIdentity = false;

            headers.forEach((h, idx) => {
                const val = row[idx];
                if (val === undefined || val === null) return;
                const cellText = String(val).trim();

                if (['mã lỗi', 'error code', 'code'].includes(h)) {
                    record.code = cellText;
                    hasIdentity = !!cellText;
                }
                else if (['mô tả', 'description', 'nội dung lỗi'].includes(h)) {
                    record.description = cellText;
                }
                else if (['khắc phục', 'fix steps', 'hướng dẫn'].includes(h)) {
                    record.fix_steps = cellText;
                }
            });

            if (hasIdentity) {
                errorsToUpsert.push(record);
            }
        }

        console.log(`Found ${errorsToUpsert.length} error codes to upsert.`);
        result.total_rows += errorsToUpsert.length;

        // Batch Upsert
        for (let i = 0; i < errorsToUpsert.length; i += 100) {
            const batch = errorsToUpsert.slice(i, i + 100);
            const { error } = await supabaseServer
                .from('error_codes')
                .upsert(batch, { onConflict: 'code' });

            if (error) {
                console.error('Error codes upsert error:', error);
                result.failed_rows += batch.length;
                localFailed += batch.length;
                result.errors.push({ sheet: sheetName, row: 0, message: `Lỗi lưu batch mã lỗi: ${error.message}` });
            } else {
                result.success_rows += batch.length;
                localSuccess += batch.length;
            }
        }

        if (result.details) {
            result.details[sheetName] = {
                type: 'error_codes',
                total: errorsToUpsert.length,
                success: localSuccess,
                failed: localFailed
            };
        }

        result.imported_data?.push({
            sheet: sheetName,
            type: 'error_codes',
            data: errorsToUpsert
        });
    }

    // ==========================================
    // 7. IMPORT MAINTENANCE STANDARDS (ĐỊNH MỨC)
    // ==========================================
    private static async importMaintenanceStandardsSheet(sheet: XLSX.WorkSheet, sheetName: string, result: ImportResult) {
        console.log(`⚡ Processing MAINTENANCE STANDARDS sheet: ${sheetName}`);

        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
        if (!data || data.length === 0) return;

        // 1. Tìm Header Row
        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(data.length, 30); i++) {
            const rowStr = JSON.stringify(data[i] || []).toLowerCase().normalize('NFC');
            // Phát hiện qua các cột đặc thù của bảng hướng dẫn bảo dưỡng
            if (rowStr.includes("vật tư bd trong tháng") || rowStr.includes("số lượng vt bd") || rowStr.includes("tên vật tư") || rowStr.includes("tên vt") || rowStr.includes("hạng mục") || rowStr.includes("mốc bd") || rowStr.includes("định mức") || rowStr.includes("vật tư")) {
                headerRowIndex = i;
                break;
            }
        }

        if (headerRowIndex === -1) {
            console.error(`❌ Sheet ${sheetName}: Cannot find valid header`);
            result.errors.push({ sheet: sheetName, row: 0, message: "Không tìm thấy tiêu đề chuẩn (Thiếu 'Tên vật tư', 'Hạng mục', hoặc 'Định mức')" });
            return;
        }

        const headers = data[headerRowIndex];
        const rows = data.slice(headerRowIndex + 1);

        const machinesToUpsert: any[] = [];
        const standardsToUpsert: any[] = [];

        console.log(`Mapping ${rows.length} rows...`);

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length === 0) continue;

            const rawRecord = this.mapRowToHeaders(headers, row);
            const code = String(rawRecord["mã quản lý"] || rawRecord["mã ts"] || rawRecord["mã tài sản"] || rawRecord["mã tb"] || rawRecord["mã máy"] || rawRecord["mã"] || "").trim();

            if (!code || code.toLowerCase() === 'stt') continue;

            // 1. Thu thập thông tin máy (Dùng Map để duy nhất theo Code)
            machinesToUpsert.push({
                code: code,
                name: rawRecord["tên thiết bị"] || rawRecord["tên ts"] || rawRecord["tên máy"] || `Máy ${code}`,
                project_name: (String(rawRecord["khối thi công"] || rawRecord["dự án"] || rawRecord["bộ phận quản lý"] || rawRecord["phòng/bộ phận quản lý"] || rawRecord["bộ phận"] || rawRecord["khối sử dụng"] || rawRecord["bộ phận sử dụng thiết bị"] || "")).trim(),
                category: rawRecord["nhóm thiết bị"] || rawRecord["loại thiết bị"],
                serial_number: rawRecord["mã vin"] || rawRecord["biển số"] || rawRecord["số khung"],
            });

            // 2. Thu thập định mức
            const interval = this.parseNumber(rawRecord["vật tư bd trong tháng"] || rawRecord["mốc bd"] || rawRecord["kỳ bd"] || rawRecord["định mức"] || rawRecord["mức bd"] || rawRecord["số giờ"]);
            const partName = rawRecord["tên vật tư"] || rawRecord["vật tư"] || rawRecord["tên vt"] || rawRecord["hạng mục"] || rawRecord["nội dung"] || rawRecord["công việc"] || rawRecord["chi tiết"];

            if (partName) {
                standardsToUpsert.push({
                    machine_code: code,
                    interval_hours: interval,
                    part_name: partName,
                    task_name: partName, // Map part_name to task_name to meet existing UNIQUE constraint
                    note: rawRecord["thông số kỹ thuật"] || rawRecord["ghi chú"] || rawRecord["diễn giải"],
                    part_code: rawRecord["mã vật tư"] || rawRecord["mã vt"] || rawRecord["thông số kỹ thuật"] || "",
                    unit: this.sanitizeUnit(rawRecord["đơn vị"] || rawRecord["đvt"] || rawRecord["unit"]),
                    quantity: this.parseNumber(rawRecord["số lượng vt bd"] || rawRecord["số lượng"] || rawRecord["sl"]),
                    maintenance_unit: rawRecord["đơn vị phụ trách bdtb"] || rawRecord["đơn vị phụ trách"]
                });
            }
        }

        console.log(`Found ${machinesToUpsert.length} raw machine entries and ${standardsToUpsert.length} standards.`);

        // --- EXECUTION ---

        // A. CẬP NHẬT DANH SÁCH MÁY (CÓ THÌ BỎ QUA - ignoreDuplicates: true)
        if (machinesToUpsert.length > 0) {
            // Lọc unique theo code
            const uniqueMachines = Array.from(new Map(machinesToUpsert.map(m => [m.code, m])).values());
            const { error: mError } = await supabaseServer
                .from('machines')
                .upsert(uniqueMachines, { onConflict: 'code', ignoreDuplicates: true });

            if (mError) console.error("Machines Import Error (Standards context):", mError);
        }

        // B. CẬP NHẬT ĐỊNH MỨC BẢO DƯỠNG (UPSERT)
        if (standardsToUpsert.length > 0) {
            result.total_rows += standardsToUpsert.length;
            let localSuccess = 0;

            for (let i = 0; i < standardsToUpsert.length; i += 100) {
                const batch = standardsToUpsert.slice(i, i + 100);
                const { error } = await supabaseServer
                    .from('maintenance_standards')
                    .upsert(batch, { onConflict: 'maintenance_standards_upsert_key' }); // Using explicit constraint name

                if (error) {
                    console.error("Maintenance Standards Batch Error:", error);
                    // Fallback to comma-separated if constraint is not found
                    const { error: fallbackError } = await supabaseServer
                        .from('maintenance_standards')
                        .upsert(batch, { onConflict: 'machine_code,interval_hours,part_name' });

                    if (fallbackError) {
                        result.failed_rows += batch.length;
                        result.errors.push({ sheet: sheetName, row: i + headerRowIndex + 1, message: `Lỗi lưu định mức: ${fallbackError.message}` });
                    } else {
                        result.success_rows += batch.length;
                        localSuccess += batch.length;
                    }
                } else {
                    result.success_rows += batch.length;
                    localSuccess += batch.length;
                }
            }

            if (result.details) {
                result.details[sheetName] = {
                    type: 'maintenance_standards',
                    total: standardsToUpsert.length,
                    success: localSuccess,
                    failed: standardsToUpsert.length - localSuccess
                };
            }
        }

        result.imported_data?.push({
            sheet: sheetName,
            type: 'maintenance_standards',
            data: standardsToUpsert
        });
    }
}


