
/**
 * Chuyên gia Fleet Management System: Hàm validate số giờ hoạt động của xe.
 * 
 * @param oldValue Số giờ hiện tại trong database.
 * @param newValue Số giờ mới người dùng nhập vào.
 * @param isFromGPS Liệu dữ liệu này có đến từ thiết bị GPS/CTMS không.
 * @param forceUpdate Nếu true, người dùng đã xác nhận ghi đè dù có cảnh báo.
 * 
 * @returns { success: boolean, message: string, warning?: boolean }
 */
export function validateEngineHours(
    oldValue: string | number,
    newValue: string | number,
    isFromGPS: boolean = false,
    forceUpdate: boolean = false
) {
    // 1. Ép kiểu về Number để tránh lỗi cộng chuỗi ("100" + "5" = "1005")
    const currentHours = Number(oldValue) || 0;
    const nextHours = Number(newValue) || 0;

    // 2. Logic: Số giờ mới không được nhỏ hơn số giờ hiện tại TRỪ KHI có flag forceUpdate
    if (nextHours < currentHours && !forceUpdate) {
        return {
            success: false,
            message: `Số giờ mới (${nextHours}) nhỏ hơn số giờ hiện tại (${currentHours}). Vui lòng xác nhận nếu đây là thay đổi đồng hồ hoặc sửa lỗi nhập liệu.`
        };
    }

    // 3. Logic GPS: Nếu xe có đồng bộ GPS và không phải GPS cập nhật, cần cảnh báo
    if (!isFromGPS && !forceUpdate && currentHours > 0) {
        return {
            success: true,
            warning: true,
            message: "Thiết bị này đang có dữ liệu giờ. Việc nhập thủ công có thể ghi đè dữ liệu tự động. Bạn có chắc chắn muốn tiếp tục?"
        };
    }

    return {
        success: true,
        message: "Hợp lệ"
    };
}

