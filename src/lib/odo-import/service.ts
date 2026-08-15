import * as XLSX from 'xlsx';
import { supabaseServer as supabase } from '@/lib/supabaseServer';
import { OdoImportValidator, ImportRow, ValidationError } from './validator';

export class OdoImportService {
    private static BATCH_SIZE = 200;

    static async processExcel(fileBuffer: Buffer, fileName: string) {
        const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];

        // Read as array of arrays to handle headers manually
        const rawData: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        // Dynamic Header Detection: Check Row 0 then Row 1
        let headerIndex = 1;
        let headerRow = rawData[1];

        const row0 = rawData[0];
        if (row0 && Array.isArray(row0)) {
            const str = row0.map(c => String(c)).join(' ').toLowerCase();
            // Standardize detection based on key columns
            if (str.includes('mã tài sản') || str.includes('mã quản lý') || str.includes('mã thiết bị')) {
                headerIndex = 0;
                headerRow = row0;
            }
        }

        const rows = rawData.slice(headerIndex + 1);

        if (!headerRow) {
            throw new Error("Không tìm thấy header hợp lệ (Không có cột Mã tài sản/Mã quản lý).");
        }

        const mapping = this.getMapping(headerRow);

        const successRows: any[] = [];
        const errors: ValidationError[] = [];
        let totalRows = 0;

        // Fetch existing data to prevent loss and enable smart recalculation
        const allCodes = rows.map(r => r[mapping.ma_quan_ly]).filter(Boolean).map(c => String(c));
        const { data: existingMachines } = await supabase
            .from('machines')
            .select('code, last_maintenance_hours, maintenance_interval, next_maintenance_hours, maintenance_status')
            .in('code', allCodes);

        const machineMap = new Map(existingMachines?.map(m => [m.code, m]));

        for (let i = 0; i < rows.length; i++) {
            const rawRow = rows[i];
            const rowNumber = i + headerIndex + 2; // Dynamic row number

            // Basic empty row check
            if (!rawRow || rawRow.length === 0 || !rawRow[mapping.ma_quan_ly]) continue;

            totalRows++;

            // Helper to get raw value only if column exists
            const getRaw = (key: keyof typeof mapping) => {
                const idx = mapping[key];
                const val = idx !== -1 ? rawRow[idx] : undefined;
                return (val === null || val === "") ? undefined : val;
            };

            const ma_quan_ly = String(getRaw('ma_quan_ly'));
            const existing = machineMap.get(ma_quan_ly);

            const data: Partial<ImportRow> = {
                rowNumber,
                ma_quan_ly,
                ncc: getRaw('ncc'),
                khoi_thi_cong: getRaw('khoi_thi_cong'),
                ngay_cap_nhat: this.parseExcelDate(getRaw('ngay_cap_nhat')),
                odo_gio_hien_tai: getRaw('odo_gio_hien_tai'),
                odo_km_hien_tai: getRaw('odo_km_hien_tai'),
                odo_gio_thuc_hien_bd: getRaw('odo_gio_thuc_hien_bd'),
                dinh_muc_bao_duong: getRaw('dinh_muc_bao_duong'),
                odo_gio_bd_ke_tiep: getRaw('odo_gio_bd_ke_tiep'),
                ghi_chu: getRaw('ghi_chu'),
            };

            const validationError = OdoImportValidator.validate(data);
            if (validationError) {
                errors.push({ row: rowNumber, message: validationError });
                continue;
            }

            const rowPayload: any = {
                ma_quan_ly: data.ma_quan_ly,
                ngay_cap_nhat: data.ngay_cap_nhat?.toISOString(),
            };

            // Map optional text fields
            if (data.ncc !== undefined) rowPayload.ncc = data.ncc;
            if (data.khoi_thi_cong !== undefined) rowPayload.khoi_thi_cong = data.khoi_thi_cong;
            if (data.ghi_chu !== undefined) rowPayload.ghi_chu = data.ghi_chu;

            // 1. ODO Hiện tại
            let hienTai = data.odo_gio_hien_tai !== undefined ? Number(data.odo_gio_hien_tai) : undefined;
            if (hienTai !== undefined) rowPayload.odo_gio_hien_tai = hienTai;

            if (data.odo_km_hien_tai !== undefined) {
                rowPayload.odo_km_hien_tai = Number(data.odo_km_hien_tai) || 0;
            }

            // 2. Thông số Bảo dưỡng - Smart Merge with existing data
            const thucHienBD = data.odo_gio_thuc_hien_bd !== undefined ? Number(data.odo_gio_thuc_hien_bd) : existing?.last_maintenance_hours;
            const dinhMuc = data.dinh_muc_bao_duong !== undefined ? Number(data.dinh_muc_bao_duong) : existing?.maintenance_interval;
            let fileNextBD = data.odo_gio_bd_ke_tiep !== undefined ? Number(data.odo_gio_bd_ke_tiep) : existing?.next_maintenance_hours;

            // Only update DB maintenance fields if explicitly provided in file
            if (data.odo_gio_thuc_hien_bd !== undefined) rowPayload.odo_gio_thuc_hien_bd = thucHienBD;
            if (data.dinh_muc_bao_duong !== undefined) rowPayload.dinh_muc_bao_duong = dinhMuc;
            if (data.odo_gio_bd_ke_tiep !== undefined) rowPayload.odo_gio_bd_ke_tiep = fileNextBD;

            // Calculate Status based on MOST RECENT data (File or DB)
            const effectiveNextBD = fileNextBD || (thucHienBD !== undefined && dinhMuc !== undefined ? Number(thucHienBD) + Number(dinhMuc) : undefined);

            if (hienTai !== undefined && effectiveNextBD !== undefined) {
                const gio_con_lai = effectiveNextBD - hienTai;
                let tinh_trang = 'CHƯA ĐẾN HẠN';
                if (gio_con_lai <= 0) tinh_trang = 'QUÁ HẠN';
                else if (gio_con_lai <= 50) tinh_trang = 'SẮP ĐẾN HẠN';

                rowPayload.gio_con_lai = gio_con_lai;
                rowPayload.tinh_trang = tinh_trang;

                // Also ensure next_maintenance_hours is synced if it was calculated from thucHien+dinhMuc and not in DB
                if (rowPayload.odo_gio_bd_ke_tiep === undefined && !existing?.next_maintenance_hours) {
                    rowPayload.odo_gio_bd_ke_tiep = effectiveNextBD;
                }
            }

            successRows.push(rowPayload);
        }

        // Execute Batch Upsert - Bắt buộc cập nhật, không bỏ qua ngày cũ
        const processedCount = await this.upsertInBatches(successRows, errors);

        // Log Import
        await supabase.from('import_logs').insert({
            file_name: fileName,
            total_rows: totalRows,
            success_rows: processedCount,
            failed_rows: totalRows - processedCount,
            error_detail: errors
        });

        return {
            total_rows: totalRows,
            success_rows: processedCount,
            failed_rows: totalRows - processedCount,
            errors
        };
    }

    private static getMapping(headerRow: any[]) {
        const normalize = (s: any) => s?.toString().toLowerCase().trim().replace(/\s+/g, ' ') || '';

        const h = (names: string[]) => {
            const index = headerRow.findIndex(val => {
                const normalizedVal = normalize(val);
                return names.some(name => normalize(name) === normalizedVal);
            });
            return index;
        };

        const mapping = {
            ma_quan_ly: h(["Mã quản lý", "Ma quan ly", "Mã tài sản", "Mã TS"]), // Updated
            ncc: h(["NCC", "Bộ phận sử dụng"]), // Updated
            khoi_thi_cong: h(["Khối thi công", "Khoi thi cong", "Bộ phận", "Dự Án hiện tại"]), // Updated
            ngay_cap_nhat: h(["Ngày cập nhật", "Ngay cap nhat"]),
            odo_gio_hien_tai: h(["ODO Giờ hiện tại", "ODO Giờ hiên tại", "ODO Gio hien tai", "Giờ máy", "ODO Giờ cập nhật"]), // Updated
            odo_km_hien_tai: h(["ODO Km hiện tại", "ODO Km hiên tại", "ODO Km hien tai", "Số KM", "ODO km cập nhật"]), // Updated
            odo_gio_thuc_hien_bd: h(["ODO Giờ thực hiện BD", "ODO Giờ thực hiên BD", "ODO Gio thuc hien BD"]),
            dinh_muc_bao_duong: h(["Định mức bảo dưỡng", "Định mức bảo dướng", "Dinh muc bao duong"]),
            odo_gio_bd_ke_tiep: h(["ODO Giờ BD kế tiếp", "Giờ BD kế tiếp", "Mốc BD tiếp", "ODO Gio BD ke tiep"]),
            ghi_chu: h(["Ghi chú", "Ghi chu"])
        };

        console.log("Import Header Mapping:", mapping);
        return mapping;
    }

    private static parseExcelDate(val: any): Date {
        if (val instanceof Date) return val;
        if (typeof val === 'number') {
            return new Date((val - 25569) * 86400 * 1000);
        }
        return new Date(val);
    }

    private static async upsertInBatches(rows: any[], errors: ValidationError[]): Promise<number> {
        let totalUpserted = 0;

        for (let i = 0; i < rows.length; i += this.BATCH_SIZE) {
            const batch = rows.slice(i, i + this.BATCH_SIZE);

            // Dynamically build upsert object to exclude undefined keys
            const upsertPayload = batch.map(r => {
                const item: any = {
                    code: r.ma_quan_ly,
                    last_maintenance_date: r.ngay_cap_nhat
                };

                if (r.ncc !== undefined) item.supplier = r.ncc;
                if (r.khoi_thi_cong !== undefined) item.project_name = r.khoi_thi_cong;
                if (r.odo_gio_hien_tai !== undefined) item.current_hours = r.odo_gio_hien_tai;
                if (r.odo_km_hien_tai !== undefined) item.current_km = r.odo_km_hien_tai;

                // Maint params
                if (r.odo_gio_thuc_hien_bd !== undefined) {
                    item.last_maintenance_hours = r.odo_gio_thuc_hien_bd;
                    item.odo_gio_thuc_hien_bd = r.odo_gio_thuc_hien_bd;
                }
                if (r.dinh_muc_bao_duong !== undefined) item.maintenance_interval = r.dinh_muc_bao_duong;
                if (r.odo_gio_bd_ke_tiep !== undefined) {
                    item.next_maintenance_hours = r.odo_gio_bd_ke_tiep;
                    item.odo_gio_bd_ke_tiep = r.odo_gio_bd_ke_tiep;
                }

                // Calculated status
                if (r.gio_con_lai !== undefined) item.gio_con_lai = r.gio_con_lai;
                if (r.tinh_trang !== undefined) {
                    item.maintenance_status = r.tinh_trang;
                    item.status = r.tinh_trang === 'QUÁ HẠN' ? 'maintenance' : 'active';
                }

                return item;
            });

            const { error } = await supabase
                .from('machines')
                .upsert(upsertPayload, { onConflict: 'code' });

            if (error) {
                console.error("Batch error:", error);
                errors.push({
                    row: i,
                    message: `Lỗi hệ thống khi lưu: ${error.message}`
                });
            } else {
                totalUpserted += batch.length;
            }
        }

        return totalUpserted;
    }
}
