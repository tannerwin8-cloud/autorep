"use client"

import { useEffect, useState, useRef } from "react"
import { getRepairTicketPrintDataAction } from "@/app/actions/repairActions"
import { useParams } from "next/navigation"
import { Printer, ArrowLeft, Loader2, Package, Image as ImageIcon } from "lucide-react"
import html2canvas from 'html2canvas'
import { Button } from "@/components/ui/button"
import { BM01Template } from "@/components/repairs/templates/BM01Template"
import { useReportConfig } from "@/hooks/useReportConfig"

// Inner component: has access to machine project name for config resolution
function BM01Print({ data, materialTicket, dbSigners }: { data: any, materialTicket: any, dbSigners: any[] }) {
    const reportRef = useRef<HTMLDivElement>(null)
    const [isExporting, setIsExporting] = useState(false)

    const machine = data.machines || {}
    const items = materialTicket.material_ticket_items || []
    const dateObj = new Date(materialTicket.created_at)
    const projectName = machine.project_name || machine.department || ''

    // Resolve config based on the machine's project → Vinalpha gets Vinalpha config, etc.
    const { config } = useReportConfig(projectName)

    const getSigner = (dept: string, role: string, entity?: string) => {
        let pool = dbSigners;
        
        const isMatch = (d1: string, d2: string) => {
            if (!d2 || d2 === "GLOBAL") return false;
            return (d1 || "").toLowerCase().includes((d2 || "").toLowerCase());
        };

        if (entity) {
            const matches = dbSigners.filter(s => isMatch(dept, s.department) && s.role === role && s.company_name === entity)
            if (matches.length > 0) return { name: matches[0].name, sign: matches[0].signature_url || "", role: matches[0].role, company: matches[0].company_name }
            
            const globalMatches = dbSigners.filter(s => s.department === "GLOBAL" && s.role === role && s.company_name === entity)
            if (globalMatches.length > 0) return { name: globalMatches[0].name, sign: globalMatches[0].signature_url || "", role: globalMatches[0].role, company: globalMatches[0].company_name }
            
            pool = dbSigners.filter(s => !s.company_name || s.company_name === entity || s.company_name === "Chung")
        }

        let signer = pool.find(s => isMatch(dept, s.department) && s.role === role)
        if (!signer) signer = pool.find(s => s.department === "GLOBAL" && s.role === role)
        return signer ? {
            name: signer.name,
            sign: signer.signature_url || "",
            role: signer.role,
            company: signer.company_name
        } : null
    }

    const dept = (machine.department || machine.project_name || '').toString()

    // Detect entity
    const rawProject = data.project_name || machine.project_name || "";
    const detectedEntity = rawProject.toUpperCase().includes("VINALPHA") ? "VINALPHA" : "VINCONS";

    const leaderInfo = getSigner(dept, "Cht / Trưởng ca / Đội trưởng", detectedEntity)
    const repairLeader = getSigner(dept, "Tổ trưởng / Trưởng ca sửa chữa", detectedEntity)
    const warehouseKeeper = getSigner(dept, "Thủ kho", detectedEntity)

    const handleExportImage = async () => {
        if (!reportRef.current) return
        setIsExporting(true)
        try {
            const canvas = await html2canvas(reportRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff' } as any)
            const image = canvas.toDataURL("image/png")
            const link = document.createElement('a')
            link.href = image
            link.download = `BM01_${machine.code}_${dateObj.toLocaleDateString('en-GB').replace(/\//g, '-')}.png`
            link.click()
        } catch (err) {
            console.error("Export error:", err)
        } finally { setIsExporting(false) }
    }

    return (
        <div className="bg-slate-50 min-h-screen pb-20 print:bg-white print:pb-0 font-serif">
            <div className="max-w-4xl mx-auto p-4 flex justify-between items-center print:hidden">
                <Button variant="ghost" onClick={() => window.close()} className="gap-2">
                    <ArrowLeft className="w-4 h-4" /> Đóng
                </Button>
                <div className="flex gap-2">
                    <Button onClick={() => window.location.href = `/repairs?edit=${data.id}`}
                        variant="outline" className="gap-2 border-orange-200 text-orange-600 hover:bg-orange-50 font-bold">
                        Chỉnh sửa
                    </Button>
                    <Button onClick={handleExportImage} disabled={isExporting}
                        className="gap-2 bg-emerald-600 hover:bg-emerald-700 font-bold">
                        {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                        Xuất ảnh
                    </Button>
                    <Button onClick={() => window.print()} className="gap-2 bg-blue-600 hover:bg-blue-700 font-bold">
                        <Printer className="w-4 h-4" /> In phiếu (BM01)
                    </Button>
                </div>
            </div>
            <style>{`
                @media print { @page { size: A4 landscape; margin: 0; } body { margin: 0; -webkit-print-color-adjust: exact; background: white !important; } }
            `}</style>
            <div ref={reportRef}>
                <BM01Template
                    data={data} machine={machine} items={items} materialTicket={materialTicket}
                    dateObj={dateObj} leaderInfo={leaderInfo} repairLeader={repairLeader}
                    warehouseKeeper={warehouseKeeper} config={config}
                />
            </div>
        </div>
    )
}

// Outer component: fetches data, then delegates to BM01Print  
export default function BM01Page() {
    const params = useParams()
    const id = params.id as string
    const [data, setData] = useState<any>(null)
    const [materialTicket, setMaterialTicket] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [dbSigners, setDbSigners] = useState<any[]>([])

    useEffect(() => {
        async function fetchData() {
            setLoading(true)
            try {
                const res = await getRepairTicketPrintDataAction(id)
                if (res.success) {
                    setData(res.ticket)
                    if (res.signers) setDbSigners(res.signers)
                    
                    const mTickets = res.mTickets
                    if (mTickets && mTickets.length > 0) {
                        const latest = mTickets[0];
                        // Normalize quantity columns for display
                        if (latest.material_ticket_items) {
                            latest.material_ticket_items = latest.material_ticket_items.map((it: any) => ({
                                ...it,
                                quantity_recovered: it.quantity_recovered ?? it.quantity_returned ?? 0
                            }));
                        }
                        setMaterialTicket(latest);
                    }
                } else {
                    console.error("Fetch print data failed:", res.error)
                }
            } catch (err) { console.error(err) }
            finally { setLoading(false) }
        }
        fetchData()
    }, [id])

    if (loading) return <div className="flex items-center justify-center min-h-screen"><Loader2 className="animate-spin text-blue-600" /></div>
    if (!data) return <div className="p-8 text-center text-slate-500">Không tìm thấy dữ liệu phiếu sửa chữa.</div>
    if (!materialTicket) return (
        <div className="p-8 text-center space-y-4 max-w-md mx-auto mt-20">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400"><Package className="w-8 h-8" /></div>
            <h3 className="font-bold text-lg">Chưa có đề nghị vật tư</h3>
            <p className="text-slate-500 text-sm">Phiếu sửa chữa này chưa được lập đề nghị cung cấp vật tư (BM01).</p>
            <Button onClick={() => window.close()} variant="outline">Quay lại</Button>
        </div>
    )

    // Project data is known — BM01Print resolves correct config per project
    return <BM01Print data={data} materialTicket={materialTicket} dbSigners={dbSigners} />
}
