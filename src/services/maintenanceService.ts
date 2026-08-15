import { adminDb } from '@/lib/firebaseAdmin';

export interface OdoUpdateResult {
    current_odo_hour: number;
    hours_since_maintenance: number;
    maintenance_status: "OK" | "DUE" | "OVERDUE";
    hours_remaining: number;
    hours_overdue: number;
}

export type MaintenanceStatus = "OK" | "DUE" | "OVERDUE";

export const maintenanceService = {
    async updateOdoHour(
        vehicleId: string,
        odoInput: number,
        maintenanceDone: boolean = false
    ): Promise<OdoUpdateResult> {
        if (!adminDb) throw new Error('Firebase admin database not initialized');

        const machinesRef = adminDb.collection('machines');
        
        let machineDocRef = machinesRef.doc(String(vehicleId));
        let machineSnap = await machineDocRef.get();
        if (!machineSnap.exists) {
            const numId = isNaN(Number(vehicleId)) ? vehicleId : Number(vehicleId);
            const querySnap = await machinesRef.where('id', '==', numId).limit(1).get();
            if (querySnap.empty) throw new Error(`Machine not found: ${vehicleId}`);
            machineDocRef = querySnap.docs[0].ref;
        }

        const MAINTENANCE_CYCLE_HOUR = 500;
        let finalVehicle: any = null;

        await adminDb.runTransaction(async (t) => {
            const doc = await t.get(machineDocRef);
            if (!doc.exists) throw new Error('Machine not found during transaction');
            const data = doc.data() as any;

            const p_new_hours = odoInput;
            const p_new_km = 0;
            const p_maintenance_date = new Date().toISOString().split('T')[0];

            let updates: any = {};
            const current_hours = Math.max(data.current_hours ?? 0, p_new_hours);
            const current_km = Math.max(data.current_km ?? 0, p_new_km);

            if (maintenanceDone) {
                const interval = data.maintenance_interval ?? 500;
                const next_maint = p_new_hours + interval;

                updates = {
                    current_hours,
                    current_km,
                    odo_gio_thuc_hien_bd: p_new_hours,
                    last_maintenance_hours: p_new_hours,
                    last_maintenance_date: p_maintenance_date,
                    odo_gio_bd_ke_tiep: next_maint,
                    next_maintenance_hours: next_maint,
                    maintenance_status: 'HOẠT ĐỘNG',
                    status: 'active',
                    updated_at: new Date().toISOString()
                };
            } else {
                updates = {
                    current_hours,
                    current_km,
                    updated_at: new Date().toISOString()
                };

                const odo_gio_bd_ke_tiep = data.odo_gio_bd_ke_tiep;
                if (odo_gio_bd_ke_tiep !== undefined && odo_gio_bd_ke_tiep !== null && odo_gio_bd_ke_tiep > 0) {
                    const remaining = odo_gio_bd_ke_tiep - current_hours;
                    if (remaining <= 0) updates.maintenance_status = 'QUÁ HẠN';
                    else if (remaining <= 50) updates.maintenance_status = 'SẮP ĐẾN HẠN';
                    else updates.maintenance_status = 'HOẠT ĐỘNG';
                }
            }

            t.update(machineDocRef, updates);
            finalVehicle = { ...data, ...updates };
        });

        const hoursSinceMaintenance = finalVehicle.current_hours - (finalVehicle.odo_gio_thuc_hien_bd || 0);

        let finalStatus: MaintenanceStatus = "OK";
        if (finalVehicle.maintenance_status === "QUÁ HẠN") finalStatus = "OVERDUE";
        else if (finalVehicle.maintenance_status === "SẮP ĐẾN HẠN") finalStatus = "DUE";

        return {
            current_odo_hour: finalVehicle.current_hours,
            hours_since_maintenance: hoursSinceMaintenance,
            maintenance_status: finalStatus,
            hours_remaining: Math.max(0, MAINTENANCE_CYCLE_HOUR - hoursSinceMaintenance),
            hours_overdue: Math.max(0, hoursSinceMaintenance - MAINTENANCE_CYCLE_HOUR)
        };
    }
};
