import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { MaterialItem } from "@/types";

export const useRepairMaterials = (repairId: string | undefined) => {
    const [materials, setMaterials] = useState<MaterialItem[]>([]);
    const [initialMaterials, setInitialMaterials] = useState<MaterialItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [ticketId, setTicketId] = useState<string | null>(null);
    const [ticketCode, setTicketCode] = useState("");

    useEffect(() => {
        if (repairId) {
            console.log('[useRepairMaterials] repairId triggered fetch:', repairId);
            fetchMaterials();
        } else {
            setMaterials([]);
            setInitialMaterials([]);
            setTicketId(null);
            setTicketCode("");
        }
    }, [repairId]);

    const fetchMaterials = async () => {
        if (!repairId) return;
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('material_tickets')
                .select('*, material_ticket_items(*)')
                .eq('repair_ticket_id', repairId)
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (data && data.length > 0) {
                const latestTicket = data[0];
                setTicketId(latestTicket.id);
                setTicketCode(latestTicket.ticket_code || "");

                let aggregatedItems: MaterialItem[] = [];
                
                for (const ticket of data) {
                    const items = (ticket.material_ticket_items || []).map((it: any) => {
                        return {
                            id: it.id,
                            ...it,
                            quantity_requested: it.quantity_requested || 0,
                            quantity_issued: it.quantity_issued || 0,
                            quantity_returned: it.quantity_recovered ?? it.quantity_returned ?? 0,
                            quantity_recovered: it.quantity_recovered ?? it.quantity_returned ?? 0,
                            created_at: it.created_at || ticket.created_at
                        };
                    });
                    aggregatedItems = [...aggregatedItems, ...items];
                }

                aggregatedItems.sort((a, b) => {
                    const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
                    const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
                    return dateA - dateB;
                });
                setMaterials(aggregatedItems);
                setInitialMaterials(JSON.parse(JSON.stringify(aggregatedItems)));
            } else {
                setTicketId(null);
                setMaterials([]);
                setInitialMaterials([]);
            }
        } catch (error) {
            console.error("fetchMaterials catch:", error);
        } finally {
            setLoading(false);
        }
    };

    return {
        materials,
        setMaterials,
        initialMaterials,
        ticketId,
        ticketCode,
        setTicketCode,
        loading,
        refreshMaterials: fetchMaterials
    };
};
