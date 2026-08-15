import { z } from "zod";

export const repairRequestSchema = z.object({
    machine_id: z.string().uuid("Vui lòng chọn mã máy hợp lệ"),
    manual_code: z.string().min(3, "Mã máy ít nhất 3 ký tự"),
    service_type: z.enum(["repair", "maintenance"], {
        error: "Vui lòng chọn loại yêu cầu",
    }),
    entry_date: z.string().min(1, "Ngày vào xưởng là bắt buộc"),
    entry_hour: z.string().min(1, "Giờ vào xưởng là bắt buộc"),
    odo_hours: z.string().refine((val) => !isNaN(parseFloat(val)), {
        message: "Số giờ (H) phải là con số",
    }),
    odo_km: z.string().optional(),
    description: z.string().min(5, "Nội dung đề xuất phải ít nhất 5 ký tự"),
    operator_name: z.string().min(2, "Họ tên người vận hành là bắt buộc"),
});

export type RepairRequestValues = z.infer<typeof repairRequestSchema>;
