import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { WarehouseMaterial } from "@/types";

export const useWarehouseData = () => {
    const [warehouseMaterials, setWarehouseMaterials] = useState<WarehouseMaterial[]>([]);
    const [loading, setLoading] = useState(false);
    const supabase = createClient();

    useEffect(() => {
        fetchWarehouseMaterials();
    }, []);

    const fetchWarehouseMaterials = async () => {
        setLoading(true);

        try {
            let allData: any[] = [];
            let from = 0;
            const step = 1000;

            while (true) {
                const { data, error } = await supabase
                    .from("warehouse_materials")
                    .select("*")
                    .order("name", { ascending: true })
                    .range(from, from + step - 1);
                
                if (error) throw error;
                
                if (data) {
                    allData = [...allData, ...data];
                    if (data.length < step) break;
                } else {
                    break;
                }
                from += step;
            }
            
            const materialsWithStock = (allData as WarehouseMaterial[]).map(item => ({
                ...item,
                current_stock: (item.stock_vincons || 0) + (item.stock_vinalpha || 0)
            }));
            
            setWarehouseMaterials(materialsWithStock);
        } catch (error) {
            console.error("fetchWarehouseMaterials error:", error);
        } finally {
            setLoading(false);
        }
    };

    return { warehouseMaterials, loading, refreshWarehouse: fetchWarehouseMaterials };
};
