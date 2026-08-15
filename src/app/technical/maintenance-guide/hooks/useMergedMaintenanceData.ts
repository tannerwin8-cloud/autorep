import { useMemo, useEffect } from 'react'
import useSWRInfinite from 'swr/infinite'
import { supabase } from "@/lib/supabaseClient"
import maintenanceDataRaw from '@/data/maintenance_data.json'

export function useMergedMaintenanceData() {
    const getKey = (pageIndex: number, previousPageData: any[]) => {
        if (previousPageData && previousPageData.length < 1000) return null;
        return `maintenance_standards?offset=${pageIndex * 1000}&limit=1000`;
    }

    const fetcher = async (url: string) => {
        const params = new URLSearchParams(url.split('?')[1]);
        const offset = parseInt(params.get('offset') || '0');
        const limit = parseInt(params.get('limit') || '1000');

        const { data, error } = await supabase
            .from('maintenance_standards')
            .select('id, machine_code, model_ref, interval_hours, part_name, part_code, donaldson_code, unit, quantity, maintenance_unit, task_name, note')
            .range(offset, offset + limit - 1)
            .order('interval_hours', { ascending: true });

        if (error) throw error;
        return data || [];
    }

    const { data: pages, error, size, setSize, mutate, isValidating } = useSWRInfinite(getKey, fetcher, {
        revalidateFirstPage: false,
        revalidateOnFocus: false,
        dedupingInterval: 30000,
        keepPreviousData: true,
    });

    // Auto-fetch remaining pages
    useEffect(() => {
        if (pages && pages.length === size && pages[pages.length - 1]?.length === 1000) {
            setSize(size + 1);
        }
    }, [pages, size, setSize]);

    // Derived merged data
    const mergedData = useMemo(() => {
        let combinedData: any = JSON.parse(JSON.stringify(maintenanceDataRaw));
        if (!pages) return combinedData;

        const dbStandards = pages.flat();
        if (dbStandards.length === 0) return combinedData;

        const grouped = dbStandards.reduce((acc: any, curr: any) => {
            const code = curr.machine_code || curr.model_ref || 'UNKNOWN';
            if (!acc[code]) acc[code] = { id: code, intervals: {} };

            const hours = String(curr.interval_hours || 0);
            if (!acc[code].intervals[hours]) acc[code].intervals[hours] = [];

            acc[code].intervals[hours].push({
                name: curr.part_name || curr.task_name,
                idCode: curr.part_code || '',
                donaldsonCode: curr.donaldson_code || '',
                unit: curr.unit || 'Cái',
                quantity: curr.quantity || 1,
                maintenance_unit: curr.maintenance_unit,
                db_id: curr.id,
                original_ref: curr.note
            });
            return acc;
        }, {});

        // Track which codes originated from machine_code vs model_ref in DB
        const dbMachineSet = new Set<string>()
        const dbModelSet = new Set<string>()
        dbStandards.forEach((row: any) => {
            if (row.machine_code) dbMachineSet.add(row.machine_code)
            if (row.model_ref) dbModelSet.add(row.model_ref)
        })

        // Convert grouped object to array of assets/models
        Object.values(grouped).forEach((asset: any) => {
            const sortedIntervalsArr = Object.entries(asset.intervals)
                .map(([hours, items]) => ({ hours, items: items as any[] }))
                .sort((a, b) => parseInt(a.hours) - parseInt(b.hours))
            const intervalsArr = sortedIntervalsArr;

            const mergeIntoList = (sourceList: any[], assetId: string) => {
                return sourceList.map((target: any) => {
                    if (target.id !== assetId) return target;

                    let updatedIntervals = [...target.intervals];

                    intervalsArr.forEach(newInterval => {
                        const eIntIdx = updatedIntervals.findIndex((i: any) => i.hours === newInterval.hours);
                        if (eIntIdx !== -1) {
                            const existingInterval = updatedIntervals[eIntIdx];
                            let mergedItems = [...existingInterval.items];
                            const dbItems = newInterval.items;

                            dbItems.forEach((dbItem: any) => {
                                if (dbItem.original_ref === 'HIDDEN') {
                                    mergedItems = mergedItems.filter(ji => ji.name !== dbItem.name);
                                    return;
                                }

                                const matchIdx = mergedItems.findIndex(jsonItem =>
                                    (jsonItem.db_id && jsonItem.db_id === dbItem.db_id) ||
                                    (dbItem.original_ref && dbItem.original_ref !== 'HIDDEN' && dbItem.original_ref === jsonItem.name) ||
                                    (jsonItem.name === dbItem.name && jsonItem.idCode === dbItem.idCode)
                                );

                                if (matchIdx !== -1) {
                                    mergedItems = mergedItems.map((oldItem, idx) =>
                                        idx === matchIdx ? {
                                            ...oldItem,
                                            ...dbItem,
                                            name: dbItem.name,
                                            idCode: dbItem.idCode,
                                            donaldsonCode: dbItem.donaldsonCode,
                                            unit: dbItem.unit,
                                            quantity: dbItem.quantity
                                        } : oldItem
                                    );
                                } else {
                                    mergedItems = [...mergedItems, dbItem];
                                }
                            });

                            updatedIntervals = updatedIntervals.map((oldInt, idx) =>
                                idx === eIntIdx ? { ...oldInt, items: mergedItems } : oldInt
                            );
                        } else {
                            updatedIntervals = [...updatedIntervals, newInterval];
                        }
                    });

                    return { ...target, intervals: updatedIntervals };
                });
            };

            combinedData.assets = mergeIntoList(combinedData.assets || [], asset.id);
            combinedData.models = mergeIntoList(combinedData.models || [], asset.id);

            // ✅ Máy/model mới hoàn toàn từ DB (không có trong JSON) → thêm trực tiếp
            const isInAssets = (combinedData.assets || []).some((a: any) => a.id === asset.id)
            const isInModels = (combinedData.models || []).some((m: any) => m.id === asset.id)

            if (!isInAssets && !isInModels) {
                const newEntry = {
                    id: asset.id,
                    model: asset.id,
                    category: 'Máy (DB)',
                    intervals: sortedIntervalsArr
                }
                if (dbMachineSet.has(asset.id)) {
                    combinedData.assets = [...(combinedData.assets || []), newEntry]
                } else {
                    combinedData.models = [...(combinedData.models || []), newEntry]
                }
            }
        });

        return combinedData;
    }, [pages]);

    return { data: mergedData, mutate, isValidating, error };
}
