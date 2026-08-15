import { db } from '@/lib/firebaseClient';
import { doc, collection, runTransaction } from 'firebase/firestore';
import { Result, handleServiceError, createSuccess } from '@/lib/error-handling';
import { logger } from '@/lib/logger';
import { uploadToSupabase } from '@/lib/supabaseStorage';
import { supabase } from '@/lib/supabaseClient'; // máy được lưu ở Supabase

export interface CreateRepairRequestDTO {
    machine_id: string;
    description: string;
    operator_name: string;
    entry_time: string;
    odo_hours: number;
    odo_km: number;
    signature_blob: Blob;
    odo_image?: File | null;
}

export class RepairService {
    static async createRequest(dto: CreateRepairRequestDTO): Promise<Result<any>> {
        try {
            logger.info('Creating repair request', { machine_id: dto.machine_id });

            // 1. Upload Signature
            const sigUrl = await uploadToSupabase(dto.signature_blob as File, `signatures/sig_${Date.now()}.png`);

            // 2. Upload ODO Image if exists
            let odoImageUrl = null;
            if (dto.odo_image) {
                odoImageUrl = await uploadToSupabase(dto.odo_image, `repairs/odo_${Date.now()}_${dto.machine_id}`);
            }

            // 3. Đọc thông tin máy từ SUPABASE (không dùng Firebase)
            const { data: v_machine, error: machineErr } = await supabase
                .from('machines')
                .select('*')
                .eq('id', dto.machine_id)
                .single();

            if (machineErr || !v_machine) {
                throw new Error('Không tìm thấy tài sản trong hệ thống');
            }

            if (dto.odo_hours < (v_machine.current_hours || 0)) {
                throw new Error(`Số giờ mới (${dto.odo_hours}) không thể thấp hơn số giờ hiện tại (${v_machine.current_hours})`);
            }

            // 4. Ghi phiếu sửa chữa vào FIREBASE
            let newTicketId = '';

            await runTransaction(db!, async (t) => {

                // Prepare tickets ref
                const ticketsRef = collection(db, 'repair_tickets');
                const newTicketRef = doc(ticketsRef);
                newTicketId = newTicketRef.id;

                // Create Ticket
                t.set(newTicketRef, {
                    machine_id: dto.machine_id,
                    entry_time: dto.entry_time,
                    request_date: dto.entry_time,
                    odo_hours: dto.odo_hours,
                    odo_km: dto.odo_km,
                    operator_name: dto.operator_name,
                    description: dto.description,
                    status: 'pending',
                    type: 'repair',
                    image_url: odoImageUrl,
                    signature_requester: sigUrl,
                    created_at: new Date().toISOString()
                });

                // Create Items
                const ticketItemsRef = doc(collection(db, 'repair_ticket_items'));
                t.set(ticketItemsRef, {
                    ticket_id: newTicketId,
                    request_content: dto.description
                });

                // Calculate Hours Diff
                const v_hours_added = dto.odo_hours - (v_machine.current_hours || 0);
                const entryDate = dto.entry_time.split('T')[0];

                if (v_hours_added > 0) {
                    const logDocId = `${dto.machine_id}_${entryDate}`;
                    const dailyLogRef = doc(db, 'daily_logs', logDocId);
                    
                    const logSnap = await t.get(dailyLogRef);
                    if (logSnap.exists()) {
                        t.update(dailyLogRef, {
                            hours_added: (logSnap.data().hours_added || 0) + v_hours_added
                        });
                    } else {
                        t.set(dailyLogRef, {
                            machine_id: dto.machine_id,
                            machine_code: v_machine.code,
                            date: entryDate,
                            hours_added: v_hours_added,
                            note: `Tự động từ phiếu repair #${newTicketId.substring(0, 8)}`,
                            created_at: new Date().toISOString()
                        });
                    }

                    const hourLogRef = doc(collection(db, 'hour_logs'));
                    t.set(hourLogRef, {
                        machine_id: dto.machine_id,
                        machine_code: v_machine.code,
                        old_hours: v_machine.current_hours || 0,
                        new_hours: dto.odo_hours,
                        source: 'repair_ticket',
                        reference_id: newTicketId,
                        note: 'Bắt đầu phiếu repair',
                        created_at: new Date().toISOString()
                    });
                }

                // Update Machine Stats
                const v_new_hours = dto.odo_hours;
                const v_interval = v_machine.maintenance_interval || 500;
                
                let v_next_maint = v_machine.next_maintenance_hours || 0;
                if (v_next_maint === 0) {
                    v_next_maint = Math.ceil((v_new_hours + 1) / v_interval) * v_interval;
                }
                const v_remaining = v_next_maint - v_new_hours;
                
                let m_status = 'HOẠT ĐỘNG';
                if (v_remaining <= 0) m_status = 'QUÁ HẠN';
                else if (v_remaining <= 50) m_status = 'SẮP ĐẾN HẠN';

                t.update(machineDocRef, {
                    next_maintenance_hours: v_next_maint,
                    odo_gio_bd_ke_tiep: v_next_maint,
                    maintenance_status: m_status,
                    current_km: Math.max(v_machine.current_km || 0, dto.odo_km),
                    updated_at: new Date().toISOString()
                });
            });

            logger.info('Repair request created successfully via Atomic Transaction', { ticket_id: newTicketId });
            return createSuccess({ success: true, ticket_id: newTicketId });
        } catch (error) {
            return handleServiceError(error);
        }
    }
}
