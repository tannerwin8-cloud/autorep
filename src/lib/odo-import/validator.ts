export interface ImportRow {
    rowNumber: number;
    ma_quan_ly: string;
    ncc?: string;
    khoi_thi_cong?: string;
    ngay_cap_nhat: Date;
    odo_gio_hien_tai: number;
    odo_km_hien_tai?: number;
    ngay_thuc_hien?: Date;
    odo_gio_thuc_hien_bd: number;
    odo_km_thuc_hien_bd?: number;
    muc_bd?: string;
    muc_bd_ke_tiep?: string;
    dinh_muc_bao_duong: number;
    odo_gio_bd_ke_tiep?: number; // Added
    ghi_chu?: string;
}

export interface ValidationError {
    row: number;
    message: string;
}

export class OdoImportValidator {
    /**
     * Rules:
     * - Nếu thiếu Mã quản lý → reject dòng
     * - Nếu ODO giờ hiện tại < ODO giờ thực hiện BD → reject dòng
     * - Nếu định mức bảo dưỡng <= 0 → reject dòng
     */
    static validate(data: Partial<ImportRow>): string | null {
        if (!data.ma_quan_ly || data.ma_quan_ly.toString().trim() === '') {
            return "Thiếu Mã quản lý.";
        }

        if (!data.ngay_cap_nhat || isNaN(data.ngay_cap_nhat.getTime())) {
            return "Ngày cập nhật không hợp lệ.";
        }

        // --- Bỏ qua các kiểm tra logic chặt chẽ theo yêu cầu ---
        // 1. Cho phép ODO hiện tại < ODO thực hiện BD
        // 2. Cho phép định mức <= 0 (Dù không khuyến khích)

        return null;
    }
}
