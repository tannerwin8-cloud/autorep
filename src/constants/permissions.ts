
/**
 * FEATURE-BASED PERMISSIONS SYSTEM
 * 
 * This file defines all available permissions in the system.
 * Permissions are granular strings that control access to specific features.
 */

export const PERMISSIONS = {
    // Machine Management
    MACHINE_VIEW_ALL: 'machine:view_all',       // View full machine details (VIN, engine, history, etc.)
    MACHINE_VIEW_COUNT: 'machine:view_count',   // View only summary counts/status dashboard
    MACHINE_CREATE: 'machine:create',
    MACHINE_EDIT: 'machine:edit',
    MACHINE_DELETE: 'machine:delete',

    // Repair Management
    REPAIR_VIEW: 'repair:view',
    REPAIR_CREATE: 'repair:create',
    REPAIR_EDIT: 'repair:edit',
    REPAIR_DELETE: 'repair:delete',

    // Activity Logs
    LOGS_VIEW: 'logs:view',

    // Reports
    REPORTS_VIEW: 'reports:view',
    REPORTS_CREATE: 'reports:create',

    // Technical & Training
    TECHNICAL_VIEW: 'technical:view',
    TRAINING_VIEW: 'training:view',

    // System Management (HR, Security, Projects)
    USERS_VIEW: 'users:view',                   // View employee list
    USERS_CREATE: 'users:create',               // Add new accounts
    USERS_EDIT: 'users:edit',                   // Edit profiles or lock accounts
    USERS_DELETE: 'users:delete',               // Delete personnel records
    ROLES_MANAGE: 'roles:manage',               // Access to Role Configurator
    SETTINGS_VIEW: 'settings:view',             // View system configs 
    SETTINGS_EDIT: 'settings:edit',             // Edit dictionaries and master data
    PROJECTS_VIEW: 'projects:view',             // View project list
    PROJECTS_CREATE: 'projects:create',         // Create projects
    PROJECTS_EDIT: 'projects:edit',             // Assign assets/users to projects

    // Warehouse & Inventory (WMS)
    WAREHOUSE_VIEW: 'warehouse:view',           // View dashboard & stock levels
    WAREHOUSE_APPROVE: 'warehouse:approve',     // Approve actual issued quantities (BM02)
    WAREHOUSE_RECOVER: 'warehouse:recover',     // Perform material recovery (Quantity Recovered)
    WAREHOUSE_STOCKTAKE: 'warehouse:stocktake', // Perform inventory checks & adjustments
    WAREHOUSE_HISTORY: 'warehouse:history',     // View detailed In/Out transaction history

    // Legacy/Composite Permissions (For compatibility)
    USERS_MANAGE: 'users:manage',               // Broad user management
    SETTINGS_MANAGE: 'settings:manage',         // Broad config management
    PROJECTS_MANAGE: 'projects:manage',         // Broad project management
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];

/**
 * HUMAN-READABLE PERMISSION LABELS (Vietnamese)
 * Used in the Role Matrix UI to help managers understand what each permission does.
 */
export const PERMISSION_LABELS: Record<string, { label: string, desc: string }> = {
    'machine:view_all': { 
        label: 'Xem chi tiết thiết bị', 
        desc: 'Xem số khung, số máy, thông số kỹ thuật và hồ sơ của máy.' 
    },
    'machine:view_count': { 
        label: 'Xem Dashboard tổng quát', 
        desc: 'Xem biểu đồ số lượng, trạng thái máy trên trang chủ.' 
    },
    'machine:create': { 
        label: 'Khai báo thiết bị mới', 
        desc: 'Thêm máy mới vào hệ thống.' 
    },
    'machine:edit': { 
        label: 'Chỉnh sửa thông tin máy', 
        desc: 'Thay đổi thông số, gán dự án, cập nhật trạng thái hoạt động.' 
    },
    'machine:delete': { 
        label: 'Xóa thiết bị', 
        desc: 'Xóa máy khỏi hệ thống (Chỉ dành cho Admin cao cấp).' 
    },
    'repair:view': { 
        label: 'Xem nhật ký sửa chữa', 
        desc: 'Xem danh sách các phiếu bảo dưỡng/sửa chữa thiết bị.' 
    },
    'repair:create': { 
        label: 'Lập phiếu sửa chữa', 
        desc: 'Tạo phiếu báo hỏng hoặc kế hoạch bảo dưỡng định kỳ.' 
    },
    'repair:edit': { 
        label: 'Cập nhật phiếu sửa chữa', 
        desc: 'Thay đổi nội dung, vật tư thay thế hoặc đóng phiếu.' 
    },
    'repair:delete': { 
        label: 'Xóa phiếu sửa chữa', 
        desc: 'Xóa các bản ghi sửa chữa bị sai lệch.' 
    },
    'logs:view': { 
        label: 'Xem nhật trình hoạt động', 
        desc: 'Truy cập dòng thời gian hoạt động của toàn bộ hệ thống.' 
    },
    'reports:view': { 
        label: 'Xem & Xuất báo cáo', 
        desc: 'Truy cập trung tâm báo cáo, xuất file Excel tổng hợp.' 
    },
    'reports:create': { 
        label: 'Xuất báo cáo tùy chỉnh', 
        desc: 'Tạo và tải các mẫu báo cáo đặc thù cho dự án.' 
    },
    'technical:view': { 
        label: 'Tra cứu tài liệu kỹ thuật', 
        desc: 'Xem catalog phụ tùng, hướng dẫn vận hành máy.' 
    },
    'training:view': { 
        label: 'Video & Tài liệu đào tạo', 
        desc: 'Xem các khóa học và video hướng dẫn an toàn/vận hành.' 
    },
    'users:view': { 
        label: 'Xem danh sách nhân sự', 
        desc: 'Xem được bảng lương, chức danh của toàn bộ người dùng.' 
    },
    'users:create': { 
        label: 'Tuyển dụng / Thêm mới', 
        desc: 'Có quyền tạo tài khoản truy cập hệ thống cho người mới.' 
    },
    'users:edit': { 
        label: 'Cập nhật hồ sơ & Phân công', 
        desc: 'Được phép đổi mật khẩu, luân chuyển công tác (gán dự án).' 
    },
    'users:delete': { 
        label: 'Khóa / Xóa tài khoản', 
        desc: 'Tạm khóa hoặc cho nghỉ việc (Tước toàn quyền truy cập).' 
    },
    'roles:manage': { 
        label: 'BỘ CÔNG CỤ PHÂN QUYỀN', 
        desc: 'Thay đổi chức năng của các đội/nhóm. Quyền lực chỉ thua Admin Tổng.' 
    },
    'settings:view': { 
        label: 'Xem bảng mã & Danh mục', 
        desc: 'Truy cập vào các thư viện quy chuẩn phụ tùng, thông số kỹ thuật nội bộ.' 
    },
    'settings:edit': { 
        label: 'Chỉnh sửa Từ điển hệ thống', 
        desc: 'Thêm/xóa các danh mục dùng chung (Vật tư mới, Phòng ban mới).' 
    },
    'projects:view': { 
        label: 'Xem mạng lưới dự án', 
        desc: 'Nhìn thấy tổng quan tất cả các dự án đang thi công và đã kết thúc.' 
    },
    'projects:create': { 
        label: 'Khai báo dự án mới', 
        desc: 'Thêm các dự án vừa trúng thầu vào danh mục theo dõi.' 
    },
    'projects:edit': { 
        label: 'Giám đốc Điều hành dự án', 
        desc: 'Khởi động, đóng dự án, điều chuyển toàn bộ thiết bị sang chi nhánh khác.' 
    },
    'warehouse:view': { 
        label: 'Quản trị Dashboard Kho', 
        desc: 'Theo dõi tồn kho, cảnh báo ROP và vật tư chậm luân chuyển.' 
    },
    'warehouse:approve': { 
        label: 'Duyệt xuất kho thực tế', 
        desc: 'Xác nhận số lượng cấp phát thực tế (Quantity Actual) cho sửa chữa.' 
    },
    'warehouse:recover': { 
        label: 'Thu hồi vật tư cũ', 
        desc: 'Thực hiện nghiệp vụ nhập kho vật tư thu hồi từ máy (Quantity Recovered).' 
    },
    'warehouse:stocktake': { 
        label: 'Kiểm kê kho bãi', 
        desc: 'Báo cáo số lượng thực tế, điều chỉnh tồn kho và chốt số liệu.' 
    },
    'warehouse:history': { 
        label: 'Xem lịch sử Xuất/Nhập', 
        desc: 'Xem chi tiết thẻ kho và biến động vật tư theo thời gian.' 
    }
};

/**
 * DEFAULT ROLE PERMISSIONS
 * 
 * Predefined sets of permissions for each role.
 */
export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
    'super_admin': Object.values(PERMISSIONS),
    'admin': Object.values(PERMISSIONS),
    'admin_tong': Object.values(PERMISSIONS),
    'project_admin': [
        'machine:view_all', 'machine:create', 'machine:edit',
        'repair:view', 'repair:create', 'repair:edit',
        'logs:view', 'reports:view', 'reports:create',
        'technical:view', 'training:view',
        'users:view', 'users:create', 'users:edit',
        'projects:view', 'projects:edit'
    ],
    'site_manager': [
        'machine:view_all',
        'machine:view_count',
        'logs:view',
        'technical:view',
        'training:view',
        'users:view',
        'projects:view'
    ],
    'technician': [
        'machine:view_all',
        'logs:view',
        'technical:view'
    ],
    'observer': [
        'machine:view_all',
        'logs:view',
        'technical:view',
        'training:view',
        'projects:view'
    ],
    'warehouse_keeper': [
        'warehouse:view',
        'warehouse:approve',
        'warehouse:recover',
        'warehouse:stocktake',
        'warehouse:history',
        'machine:view_all',
        'repair:view',
        'repair:edit',
        'technical:view',
        'projects:view'
    ]
};

/**
 * ROLE LABELS
 * Vietnamese labels for display
 */
export const ROLE_LABELS: Record<string, string> = {
    'super_admin': 'Admin Tổng',
    'admin': 'Quản trị viên',
    'admin_tong': 'Admin Tổng',
    'project_admin': 'Admin Dự án',
    'site_manager': 'Ban chỉ huy (BCH)',
    'technician': 'Kỹ thuật viên',
    'warehouse_keeper': 'Thủ kho (Warehouse)',
    'observer': 'Chế độ Xem (Read-only)'
};
