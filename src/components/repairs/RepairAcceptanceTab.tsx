import React from 'react'
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { CheckCircle } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const HOURS = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));

interface RepairAcceptanceTabProps {
    acceptanceMsg: {
        completed_date: string;
        completed_time: string;
        repair_team: string; // Workers
        team_leader: string; // New: Official signer
        warehouse_keeper: string;
        solution: string;
    };
    setAcceptanceMsg: (msg: any) => void;
    dbSigners: any[];
    entity: string;
}

export const RepairAcceptanceTab: React.FC<RepairAcceptanceTabProps> = ({
    acceptanceMsg,
    setAcceptanceMsg,
    dbSigners,
    entity
}) => {
    // Filter logic
    const filteredSigners = React.useMemo(() => {
        if (!dbSigners || !dbSigners.length) return [];
        
        let pool = dbSigners;
        if (entity) {
            // Priority: people with exact company name
            const companySigners = dbSigners.filter(s => s.company_name === entity);
            if (companySigners.length > 0) {
                // If we found people specific to this company, use them exclusively for company roles
                pool = dbSigners.filter(s => {
                    if (s.role.includes("Tổ trưởng") || s.role.includes("TP. Kỹ thuật") || s.role.includes("Giám đốc")) {
                        // For company-sensitive roles, only show those belonging to this company or generic
                        return s.company_name === entity || !s.company_name || s.company_name === "Chung";
                    }
                    return true;
                });
            }
        }

        return pool.filter(s => {
            // Exclude people explicitly assigned to the WRONG company
            if (entity && s.company_name && s.company_name !== entity && s.company_name !== "Chung") {
                return false;
            }
            return true;
        });
    }, [dbSigners, entity]);

    const teamLeaders = filteredSigners.filter(s => s.role.includes("Tổ trưởng"));
    const warehouseKeepers = filteredSigners.filter(s => s.role.includes("Thủ kho"));

    return (
        <div className="bg-slate-50 p-6 rounded-xl space-y-4">
            <h4 className="font-semibold text-blue-800 flex items-center gap-2">
                <CheckCircle className="w-5 h-5" /> Kết quả xử lý & Nghiệm thu
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                    <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Ngày & Giờ hoàn thành</Label>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <Input
                                type="date"
                                value={acceptanceMsg.completed_date}
                                onChange={e => setAcceptanceMsg({ ...acceptanceMsg, completed_date: e.target.value })}
                                className="bg-white flex-1 rounded-xl h-11 border-slate-200"
                            />
                            <div className="flex items-center gap-1 w-full sm:w-auto">
                                <Select
                                    value={acceptanceMsg.completed_time?.split(':')[0] || '00'}
                                    onValueChange={(v) => {
                                        const m = acceptanceMsg.completed_time?.split(':')[1] || '00';
                                        setAcceptanceMsg({ ...acceptanceMsg, completed_time: `${v}:${m}` });
                                    }}
                                >
                                    <SelectTrigger className="w-[72px] bg-white rounded-xl h-11 border-slate-200 px-2 font-bold">
                                        <SelectValue placeholder="HH" />
                                    </SelectTrigger>
                                    <SelectContent className="h-[200px]">
                                        {HOURS.map(h => (
                                            <SelectItem key={h} value={h}>{h}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <span className="font-bold text-slate-400">:</span>
                                <Select
                                    value={acceptanceMsg.completed_time?.split(':')[1] || '00'}
                                    onValueChange={(v) => {
                                        const h = acceptanceMsg.completed_time?.split(':')[0] || '00';
                                        setAcceptanceMsg({ ...acceptanceMsg, completed_time: `${h}:${v}` });
                                    }}
                                >
                                    <SelectTrigger className="w-[72px] bg-white rounded-xl h-11 border-slate-200 px-2 font-bold">
                                        <SelectValue placeholder="MM" />
                                    </SelectTrigger>
                                    <SelectContent className="h-[200px]">
                                        {MINUTES.map(m => (
                                            <SelectItem key={m} value={m}>{m}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Danh sách thợ thực hiện</Label>
                        <Input
                            placeholder="Nhập tên thợ hoặc danh sách thợ..."
                            value={acceptanceMsg.repair_team}
                            onChange={e => setAcceptanceMsg({ ...acceptanceMsg, repair_team: e.target.value })}
                            className="bg-white rounded-xl h-11 border-slate-200"
                        />
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-500 uppercase flex items-center justify-between">
                            <span>Tổ trưởng / Trưởng ca sửa chữa</span>
                            {!entity && <span className="text-[10px] text-red-500 font-black animate-pulse">Vui lòng chọn pháp nhân!</span>}
                        </Label>
                        <Select
                            value={acceptanceMsg.team_leader}
                            onValueChange={v => setAcceptanceMsg({ ...acceptanceMsg, team_leader: v })}
                            disabled={!entity}
                        >
                            <SelectTrigger className="bg-white rounded-xl h-11 border-slate-200 font-bold text-slate-700">
                                <SelectValue placeholder={entity ? "Chọn tổ trưởng..." : "Vui lòng chọn pháp nhân..."} />
                            </SelectTrigger>
                            <SelectContent>
                                {teamLeaders.map(s => (
                                    <SelectItem key={s.id} value={s.name}>
                                        <div className="flex flex-col py-1">
                                            <span className="font-bold text-slate-900">{s.name}</span>
                                            <span className="text-[10px] text-slate-500 font-medium italic">
                                                {s.role} - {s.department || "Chung"}
                                            </span>
                                        </div>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Thủ kho</Label>
                        <Select
                            value={acceptanceMsg.warehouse_keeper}
                            onValueChange={v => setAcceptanceMsg({ ...acceptanceMsg, warehouse_keeper: v })}
                            disabled={!entity}
                        >
                            <SelectTrigger className="bg-white rounded-xl h-11 border-slate-200 font-bold text-slate-700">
                                <SelectValue placeholder={entity ? "Chọn thủ kho..." : "Vui lòng chọn pháp nhân..."} />
                            </SelectTrigger>
                            <SelectContent>
                                {warehouseKeepers.map(s => (
                                    <SelectItem key={s.id} value={s.name}>
                                        <div className="flex flex-col py-1">
                                            <span className="font-bold text-slate-900">{s.name}</span>
                                            <span className="text-[10px] text-slate-500 font-medium italic">
                                                {s.role} - {s.department || "Chung"}
                                            </span>
                                        </div>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="col-span-1 md:col-span-2 space-y-1">
                    <Label className="text-xs font-bold text-slate-500 uppercase">Nội dung công việc thực hiện / Kết quả</Label>
                    <textarea
                        className="flex min-h-[120px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 font-medium"
                        placeholder="Mô tả chi tiết hạng mục đã thay thế, thông số kỹ thuật, lỗi phát sinh..."
                        value={acceptanceMsg.solution}
                        onChange={e => setAcceptanceMsg({ ...acceptanceMsg, solution: e.target.value })}
                    />
                </div>
            </div>

            <div className="bg-blue-50/50 p-4 rounded-lg border border-blue-100 flex gap-3 text-sm text-blue-800">
                <div className="shrink-0">💡</div>
                <p>Khi điền <span className="font-bold">Nội dung xử lý</span>, hệ thống sẽ tự động cập nhật trạng thái phiếu thành <span className="font-bold text-green-700">Đã hoàn thành</span>.</p>
            </div>
        </div>
    )
}
