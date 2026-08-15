export const ROLES = {
    SUPER_ADMIN: 'super_admin',
    ADMIN: 'admin',
    ADMIN_TONG: 'admin_tong',
    TECHNICIAN: 'technician',
    OPERATOR: 'operator',
} as const;

export const MACHINE_STATUS = {
    ACTIVE: 'active',
    MAINTENANCE: 'maintenance',
    BROKEN: 'broken',
    DISPOSED: 'disposed',
} as const;

export const TICKET_STATUS = {
    PENDING: 'pending',
    APPROVED: 'approved',
    IN_PROGRESS: 'in_progress',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
} as const;

export const DEPARTMENTS = [
    'Phòng Cơ giới',
    'Phòng Kỹ thuật',
    'Phòng Kế hoạch',
    'Văn phòng Công ty',
] as const;

// Pháp nhân (Legal Entities)
export const ENTITIES = {
    VINCONS:  'VINCONS',
    VINALPHA: 'VINALPHA',
} as const;
export type EntityCode = keyof typeof ENTITIES;

export const ENTITY_LABELS: Record<string, string> = {
    VINCONS:  'VINCONS',
    VINALPHA: 'VINALPHA',
};

export const ENTITY_COLORS: Record<string, { text: string; bg: string; border: string }> = {
    VINCONS:  { text: 'text-blue-700',   bg: 'bg-blue-50',   border: 'border-blue-200' },
    VINALPHA: { text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
};
