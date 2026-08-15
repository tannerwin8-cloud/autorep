import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, CheckSquare, PlusCircle, AlertCircle, Loader2 } from "lucide-react";
import maintenanceDataRaw from "@/data/maintenance_data.json";
import { cn } from "@/lib/utils";
import { createClient } from "@/utils/supabase/client";
interface MaintenanceItem {
    name: string;
    idCode?: string | number;
    unit: string;
    quantity: number;
    donaldsonCode?: string;
}

interface MaintenanceInterval {
    hours: string;
    items: MaintenanceItem[];
}

interface AssetData {
    id: string;
    model: string;
    intervals: MaintenanceInterval[];
}

interface MaintenanceIntervalSelectorProps {
    machineCode: string;
    onAddItems: (items: any[]) => void;
    currentMaterials: any[];
}

export const MaintenanceIntervalSelector: React.FC<MaintenanceIntervalSelectorProps> = ({
    machineCode,
    onAddItems,
    currentMaterials
}) => {
    const [assetData, setAssetData] = useState<AssetData | null>(null);
    const [selectedInterval, setSelectedInterval] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});

    useEffect(() => {
        if (!machineCode) return;

        const fetchData = async () => {
            setLoading(true);
            try {
                // 1. Fetch from Supabase
                const supabase = createClient();
                const { data: dbStandards } = await supabase
                    .from('maintenance_standards')
                    .select('*')
                    .eq('machine_code', machineCode);

                // 2. Fetch from Local JSON
                const jsonAsset = (maintenanceDataRaw as any).assets.find((a: any) => a.id === machineCode);

                // 3. Merging Logic
                let mergedIntervals: Record<string, MaintenanceItem[]> = {};

                // Process JSON first (as baseline)
                if (jsonAsset?.intervals) {
                    jsonAsset.intervals.forEach((inv: any) => {
                        mergedIntervals[inv.hours] = inv.items.map((it: any) => ({
                            name: it.name,
                            idCode: it.idCode,
                            unit: it.unit || 'Cái',
                            quantity: it.quantity || 1,
                            donaldsonCode: it.donaldsonCode
                        }));
                    });
                }

                // Process DB (Overriding, Adding, or Hiding)
                if (dbStandards && dbStandards.length > 0) {
                    dbStandards.forEach(s => {
                        const hr = s.interval_hours?.toString() || 'Other';

                        // HIDDEN Marker handling: Remove the item from the list
                        if (s.note === 'HIDDEN') {
                            if (mergedIntervals[hr]) {
                                mergedIntervals[hr] = mergedIntervals[hr].filter(it => it.name !== s.part_name);
                            }
                            return;
                        }

                        // Placeholder handling for generic config
                        const isPlaceholder = s.part_name === 'Bảo dưỡng' && s.quantity === 1 && s.unit === 'Cái';
                        if (isPlaceholder && mergedIntervals[hr] && mergedIntervals[hr].length > 0) {
                            return;
                        }

                        if (!mergedIntervals[hr]) mergedIntervals[hr] = [];

                        // Smart Match & Replace
                        const matchIdx = mergedIntervals[hr].findIndex(existing =>
                            existing.name === s.part_name || (s.note && existing.name === s.note)
                        );

                        const newItem = {
                            name: s.part_name,
                            idCode: s.part_code,
                            unit: s.unit || 'Cái',
                            quantity: s.quantity || 1,
                            donaldsonCode: s.donaldson_code
                        };

                        if (matchIdx !== -1) {
                            mergedIntervals[hr][matchIdx] = newItem;
                        } else {
                            mergedIntervals[hr].push(newItem);
                        }
                    });
                }

                const intervalsArray: MaintenanceInterval[] = Object.entries(mergedIntervals).map(([hours, items]) => ({
                    hours,
                    items
                })).sort((a, b) => {
                    const aH = parseInt(a.hours) || 0;
                    const bH = parseInt(b.hours) || 0;
                    return aH - bH;
                });

                if (intervalsArray.length > 0) {
                    setAssetData({
                        id: machineCode,
                        model: jsonAsset?.model || '',
                        intervals: intervalsArray
                    });
                } else {
                    setAssetData(null);
                }
            } catch (err) {
                console.error("Failed to load standards", err);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [machineCode]);

    const handleSelectInterval = (hours: string) => {
        if (hours === selectedInterval) {
            setSelectedInterval(null);
            setCheckedItems({});
        } else {
            setSelectedInterval(hours);
            // Pre-check all items in this interval
            const interval = assetData?.intervals.find(i => i.hours === hours);
            if (interval) {
                const initial: Record<number, boolean> = {};
                interval.items.forEach((_, idx) => { initial[idx] = true; });
                setCheckedItems(initial);
            }
        }
    };

    const toggleItem = (idx: number) => {
        setCheckedItems(prev => ({
            ...prev,
            [idx]: !prev[idx]
        }));
    };

    const addIntervalItems = (hours: string) => {
        const interval = assetData?.intervals.find(i => i.hours === hours);
        if (!interval) return;

        const newItems = interval.items
            .filter((_, idx) => checkedItems[idx])
            .map(item => {
                const qty = item.quantity;
                const isOil = item.name.toLowerCase().includes('dầu') && !item.name.toLowerCase().includes('lọc');

                return {
                    material_name: item.name,
                    material_code: item.idCode || item.donaldsonCode || '',
                    unit: item.unit || 'Cái',
                    quantity_requested: qty,
                    quantity_issued: qty,
                    quantity_returned: isOil ? Math.max(0, qty - 1) : qty,
                    notes: `Định mức ${hours}h`
                };
            });

        if (newItems.length > 0) {
            onAddItems(newItems);
        }
        setSelectedInterval(null);
        setCheckedItems({});
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center p-8 bg-slate-50 rounded-2xl border border-dashed">
                <Loader2 className="w-6 h-6 text-blue-500 animate-spin mr-2" />
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Đang tải định mức chuyên dụng...</span>
            </div>
        );
    }

    if (!assetData) {
        return (
            <div className="p-4 bg-orange-50 rounded-xl border border-orange-100 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-orange-500 shrink-0" />
                <p className="text-xs font-medium text-orange-700">
                    Chưa có định mức bảo dưỡng chuẩn cho máy <span className="font-bold">{machineCode}</span>.
                </p>
            </div>
        );
    }

    const intervals = assetData.intervals || [];

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
            <div className="flex flex-wrap gap-2">
                {intervals.map((interval) => {
                    const hasItemsInList = interval.items.some(item =>
                        currentMaterials.some(cm => cm.material_name === item.name)
                    );

                    return (
                        <Button
                            key={interval.hours}
                            type="button"
                            variant={selectedInterval === interval.hours ? "default" : "outline"}
                            size="sm"
                            onClick={() => handleSelectInterval(interval.hours)}
                            className={cn(
                                "rounded-full h-10 px-4 font-black transition-all border-2",
                                selectedInterval === interval.hours
                                    ? "bg-blue-600 border-blue-700 shadow-md scale-105"
                                    : hasItemsInList
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                        : "hover:border-blue-200 hover:bg-blue-50 text-slate-600 border-slate-200"
                            )}
                        >
                            <Clock className="w-3.5 h-3.5 mr-2" />
                            MỨC {interval.hours}H
                        </Button>
                    );
                })}
            </div>

            {selectedInterval && (
                <div className="bg-white border-2 border-blue-500 rounded-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                    <div className="bg-blue-600 p-4 flex justify-between items-center">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black text-blue-100 uppercase tracking-widest leading-none mb-1">
                                PHIẾU BẢO DƯỠNG ĐỊNH KỲ
                            </span>
                            <span className="text-sm font-black text-white uppercase tracking-tight">
                                Vật tư định mức {selectedInterval} Giờ
                            </span>
                        </div>
                        <Badge className="bg-white/20 text-white border-none py-1 px-3 rounded-lg">
                            {Object.values(checkedItems).filter(Boolean).length} / {intervals.find(i => i.hours === selectedInterval)?.items.length} hạng mục
                        </Badge>
                    </div>

                    <div className="divide-y max-h-[300px] overflow-y-auto custom-scrollbar">
                        {intervals.find(i => i.hours === selectedInterval)?.items.map((item, idx) => {
                            const isAlreadyInList = currentMaterials.some(m => m.material_name === item.name);
                            const isChecked = !!checkedItems[idx];
                            return (
                                <div
                                    key={idx}
                                    className={cn(
                                        "p-3.5 flex items-center justify-between transition-colors cursor-pointer select-none",
                                        isChecked ? "bg-white" : "bg-slate-50 opacity-60",
                                        isAlreadyInList && "bg-emerald-50/30"
                                    )}
                                    onClick={() => toggleItem(idx)}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className={cn(
                                            "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border-2 transition-all",
                                            isChecked
                                                ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                                                : "bg-white border-slate-200 text-slate-300"
                                        )}>
                                            {isChecked ? <CheckSquare className="w-5 h-5" /> : <PlusCircle className="w-4 h-4" />}
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                            <span className={cn(
                                                "text-[13px] font-bold truncate",
                                                isChecked ? "text-slate-900" : "text-slate-400 font-medium"
                                            )}>
                                                {item.name}
                                                {isAlreadyInList && <span className="ml-2 text-[9px] text-emerald-600 font-black uppercase tracking-tighter">(Đã có)</span>}
                                            </span>
                                            <div className="flex items-center gap-2 mt-0.5">
                                                <span className={cn(
                                                    "text-[10px] font-mono font-bold px-1.5 py-0.5 rounded",
                                                    isChecked ? "bg-slate-100 text-slate-500" : "bg-slate-50 text-slate-300"
                                                )}>
                                                    {item.quantity} {item.unit}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className={cn(
                                        "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all",
                                        isChecked ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white"
                                    )}>
                                        {isChecked && <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
                        <Button
                            variant="outline"
                            onClick={() => setSelectedInterval(null)}
                            className="flex-1 rounded-xl h-11 font-black text-xs text-slate-500 border-slate-200"
                        >
                            ĐÓNG
                        </Button>
                        <Button
                            onClick={() => addIntervalItems(selectedInterval)}
                            disabled={Object.values(checkedItems).filter(Boolean).length === 0}
                            className="flex-[2] bg-blue-600 hover:bg-blue-700 text-white font-black h-11 rounded-xl shadow-lg shadow-blue-200 active:scale-95 disabled:grayscale disabled:opacity-50 transition-all"
                        >
                            <PlusCircle className="w-5 h-5 mr-2" />
                            THÊM {Object.values(checkedItems).filter(Boolean).length} MỤC ĐÃ CHỌN
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
};
