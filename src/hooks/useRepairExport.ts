import { useState } from "react"
import JSZip from 'jszip'
import html2canvas from 'html2canvas'
import * as XLSX from 'xlsx'
import { createClient } from '@/utils/supabase/client'
import { getRepairTicketPrintDataAction } from "@/app/actions/repairActions"

interface ExportProps {
    repairs: any[]
    projects?: string[]
    departments?: string[]
}

export const useRepairExport = () => {
    const [isExporting, setIsExporting] = useState(false)
    const [exportProgress, setExportProgress] = useState('')
    const [exportItem, setExportItem] = useState<{ type: 'BM01' | 'BM02', props: any } | null>(null)

    const handleExportPdf = async (selectedIds: string[], filteredRepairs: any[], getSigner: (dept: string, role: string, entity?: string) => any) => {
        setIsExporting(true)
        setExportProgress('Đang chuẩn bị thư viện PDF...')
        
        try {
            const { jsPDF } = await import('jspdf')
            const { setupPdfFonts, drawBM01, drawBM02 } = await import('@/lib/utils/pdfExport')
            
            const pdf = new jsPDF('l', 'mm', 'a4')
            await setupPdfFonts(pdf)
            
            const selectedRepairs = selectedIds.length > 0 ? filteredRepairs.filter(r => selectedIds.includes(r.id)) : filteredRepairs
            if (selectedRepairs.length === 0) {
                alert("Vui lòng chọn ít nhất một phiếu để xuất PDF.")
                setIsExporting(false)
                setExportProgress('')
                return
            }
            const total = selectedRepairs.length
            
            setExportProgress('Đang tải dữ liệu...')
            const repairIds = selectedRepairs.map(r => r.id)
            const supabase = createClient()
            
            // Fetch report configs
            const { data: reportSettings } = await supabase.from('report_settings').select('*').like('key', 'report_config_%')
            const reportConfigs = (reportSettings || []).map((doc: any) => ({ ...doc.value, project_key: doc.key.replace('report_config_', '') }))

            let isFirstPage = true;

            for (let i = 0; i < total; i++) {
                const repair = selectedRepairs[i]
                setExportProgress(`Đang tải dữ liệu và vẽ ${i + 1}/${total} phiếu...`)

                let fullData = { ...repair }
                let materialTicket: any = null
                let rItems: any[] = []

                const res = await getRepairTicketPrintDataAction(repair.id)
                if (res.success) {
                    const ticketData = res.ticket
                    fullData = {
                        ...repair,
                        ...ticketData,
                        repair_team: ticketData?.repair_team || repair.repair_team,
                        operator_name: ticketData?.operator_name || repair.operator_name
                    }
                    
                    rItems = ticketData?.repair_ticket_items || []
                    
                    if (res.mTickets && res.mTickets.length > 0) {
                        materialTicket = res.mTickets[0]
                        materialTicket.material_ticket_items = materialTicket.material_ticket_items || []
                    }
                }

                const machine = (fullData as any).machines || {}
                const dept = (machine.department || machine.project_name || '').toString()
                
                const rawProject = (fullData as any).project_name || machine.project_name || "";
                const detectedEntity = rawProject.toUpperCase().includes("VINALPHA") ? "VINALPHA" : "VINCONS";
                
                // Resolve config
                let resolvedConfig = reportConfigs.find((c: any) => c.project_key === rawProject)
                if (!resolvedConfig) resolvedConfig = reportConfigs.find((c: any) => c.project_key !== 'GLOBAL' && (rawProject.toLowerCase().includes(c.project_key.toLowerCase()) || c.project_key.toLowerCase().includes(rawProject.toLowerCase())))
                if (!resolvedConfig) resolvedConfig = reportConfigs.find((c: any) => c.project_key === 'GLOBAL')
                
                const logoUrlOverride = resolvedConfig?.logo_url;

                const leaderInfo = getSigner(dept, "Cht / Trưởng ca / Đội trưởng", detectedEntity)
                const repairLeader = getSigner(dept, "Tổ trưởng / Trưởng ca sửa chữa", detectedEntity)
                const warehouseKeeper = getSigner(dept, "Thủ kho", detectedEntity)

                const dateObj = new Date(fullData.created_at || (fullData as any).entry_time || fullData.date)
                const completionDate = (fullData as any).completion_time || fullData.completed_date

                // 1. Draw BM02 FIRST
                if (!isFirstPage) pdf.addPage('a4', 'l')
                isFirstPage = false
                
                if (rItems.length === 0 && (fullData as any).description) {
                    rItems = [{
                        request_content: (fullData as any).description,
                        technical_solution: repair.cause || (fullData as any).cause || '',
                        request_notes: ''
                    }];
                }

                (fullData as any).repair_ticket_items = rItems;

                await drawBM02(pdf, fullData, machine, rItems, repair.id, dateObj, completionDate, leaderInfo, repairLeader, materialTicket, detectedEntity, logoUrlOverride, resolvedConfig)

                // 2. Draw BM01 SECOND
                pdf.addPage('a4', 'l')
                await drawBM01(pdf, fullData, machine, materialTicket?.material_ticket_items || [], materialTicket || null, materialTicket?.created_at ? new Date(materialTicket.created_at) : dateObj, leaderInfo, repairLeader, warehouseKeeper, detectedEntity, logoUrlOverride, resolvedConfig)
            }

            setExportProgress('Đang lưu file PDF...')
            pdf.save(`SuaChua_${new Date().toISOString().slice(0, 10)}.pdf`)

        } catch (err: any) {
            console.error("Export pdf failed:", err)
            alert("Lỗi khi xuất file PDF: " + (err.message || JSON.stringify(err)))
        } finally {
            setIsExporting(false)
            setExportProgress('')
        }
    }

    const handleExportExcel = async (selectedIds: string[], filteredRepairs: any[]) => {
        setIsExporting(true)
        setExportProgress('Đang lấy dữ liệu chi tiết...')

        try {
            const exports = selectedIds.length > 0
                ? filteredRepairs.filter(r => selectedIds.includes(r.id))
                : filteredRepairs

            const excelData: any[] = []

            for (let i = 0; i < exports.length; i++) {
                const r = exports[i]
                setExportProgress(`Đang xử lý ${i + 1}/${exports.length}...`)

                const res = await getRepairTicketPrintDataAction(r.id)
                let ticket = null
                let materials: any[] = []

                if (res.success) {
                    ticket = res.ticket
                    if (res.mTickets && res.mTickets.length > 0) {
                        materials = res.mTickets[0].material_ticket_items || []
                    }
                }

                // Base data mapping helper to ensure order
                const mapRow = (m: any = {}) => ({
                    "Mã tài sản": r.machine_code || (ticket as any)?.machine_code || '',
                    "Ngày nhận báo hỏng": r.date ? new Date(r.date).toLocaleDateString('vi-VN') : '',
                    "Giờ máy": r.hours_at_repair || r.odo_hours || 0,
                    "Số Km": r.odo_km || r.current_km || 0,
                    "Nội dung hư hỏng": r.issue || r.description || (ticket as any)?.repair_content || '',
                    "Mã vật tư": m.material_code || '',
                    "TÊN VẬT TƯ SỬA CHỮA": m.material_name || '',
                    "Số lượng": m.quantity_issued || 0,
                    "Thu hồi": m.quantity_recovered || m.quantity_returned || 0,
                    "Giờ vào xưởng": (r.entry_time || (ticket as any)?.entry_time) ? new Date(r.entry_time || (ticket as any)?.entry_time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
                    "Giờ ra xưởng": (r.completion_time || (ticket as any)?.completion_time) ? new Date(r.completion_time || (ticket as any)?.completion_time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
                    "Người thực hiện / Đội sửa chữa": r.repair_team || (ticket as any)?.repair_team || '',
                    "Người báo hỏng / Vận hành": r.operator_name || (ticket as any)?.operator_name || ''
                })

                if (materials.length > 0) {
                    materials.forEach((m: any) => {
                        excelData.push(mapRow(m))
                    })
                } else {
                    excelData.push(mapRow())
                }
            }

            // Separate data
            const maintenanceData = excelData.filter(d =>
                (d["Nội dung hư hỏng"] || '').includes("Bảo dưỡng") ||
                (d["Nội dung hư hỏng"] || '').includes("BDDK")
            )
            const repairData = excelData.filter(d => !maintenanceData.includes(d))

            const wb = XLSX.utils.book_new()

            // 1. Repair Sheet
            if (repairData.length > 0) {
                const wsRepair = XLSX.utils.json_to_sheet(repairData)
                const wscolsRepair = [
                    { wch: 15 }, // Mã tài sản
                    { wch: 20 }, // Ngày báo hỏng
                    { wch: 10 }, // Giờ máy
                    { wch: 10 }, // Số Km
                    { wch: 40 }, // Nội dung hỏng
                    { wch: 15 }, // Mã vật tư
                    { wch: 30 }, // TÊN VẬT TƯ SỬA CHỮA
                    { wch: 10 }, // Số lượng
                    { wch: 10 }, // Thu hồi
                    { wch: 15 }, // Giờ vào
                    { wch: 15 }, // Giờ ra
                    { wch: 30 }, // Đội sửa chữa
                    { wch: 25 }, // Người báo hỏng
                ]
                wsRepair['!cols'] = wscolsRepair
                XLSX.utils.book_append_sheet(wb, wsRepair, "NhatKySuaChua")
            }

            // 2. Maintenance Sheet
            if (maintenanceData.length > 0) {
                const wsMaint = XLSX.utils.json_to_sheet(maintenanceData)
                const wscolsMaint = [
                    { wch: 15 }, // Mã tài sản
                    { wch: 20 }, // Ngày báo hỏng
                    { wch: 10 }, // Giờ máy
                    { wch: 10 }, // Số Km
                    { wch: 40 }, // Nội dung hỏng
                    { wch: 15 }, // Mã vật tư
                    { wch: 30 }, // TÊN VẬT TƯ SỬA CHỮA
                    { wch: 10 }, // Số lượng
                    { wch: 10 }, // Thu hồi
                    { wch: 15 }, // Giờ vào
                    { wch: 15 }, // Giờ ra
                    { wch: 30 }, // Đội sửa chữa
                    { wch: 25 }, // Người báo hỏng
                ]
                wsMaint['!cols'] = wscolsMaint
                XLSX.utils.book_append_sheet(wb, wsMaint, "NhatKyBaoDuong")
            }

            // Fallback if empty to avoid error
            if (wb.SheetNames.length === 0) {
                const ws = XLSX.utils.json_to_sheet([])
                XLSX.utils.book_append_sheet(wb, ws, "Sheet1")
            }

            XLSX.writeFile(wb, `NhatKySuCo_${new Date().toISOString().slice(0, 10)}.xlsx`)

        } catch (error) {
            console.error("Export Excel detailed failed:", error)
            alert("Lỗi khi xuất Excel. Vui lòng thử lại.")
        } finally {
            setIsExporting(false)
            setExportProgress('')
        }
    }

    const handleExportZip = async (selectedIds: string[], filteredRepairs: any[], getSigner: (dept: string, role: string, entity?: string) => any) => {
        setIsExporting(true)
        setExportProgress('Đang chuẩn bị...')
        const zip = new JSZip()
        const BATCH_SIZE = 5

        try {
            const selectedRepairs = filteredRepairs.filter(r => selectedIds.includes(r.id))
            const total = selectedRepairs.length

            for (let i = 0; i < total; i++) {
                const repair = selectedRepairs[i]
                setExportProgress(`Đang xử lý ${i + 1}/${total} phiếu...`)

                if (i > 0 && i % BATCH_SIZE === 0) {
                    await new Promise(resolve => setTimeout(resolve, 100))
                }

                const folderName = `${repair.machine_code}-${repair.id.slice(0, 6)}`
                const folder = zip.folder(folderName)
                if (!folder) continue

                // 1. ODO Image
                const odoUrl = repair.image_url || repair.signature_url
                if (odoUrl) {
                    try {
                        const resp = await fetch(odoUrl)
                        const blob = await resp.blob()
                        folder.file(`ODO.png`, blob)
                    } catch (e) {
                        console.error("Failed to fetch ODO image", e)
                    }
                }

                // Prepare Data
                let fullData = { ...repair }
                let items: any[] = []
                let materialTicket: any = null

                const res = await getRepairTicketPrintDataAction(repair.id)
                if (res.success) {
                    const ticketData = res.ticket
                    fullData = {
                        ...repair,
                        ...ticketData,
                        repair_team: ticketData?.repair_team || repair.repair_team,
                        operator_name: ticketData?.operator_name || repair.operator_name
                    }
                    
                    items = ticketData?.repair_ticket_items || []
                    
                    if (res.mTickets && res.mTickets.length > 0) {
                        materialTicket = res.mTickets[0]
                        materialTicket.material_ticket_items = materialTicket.material_ticket_items || []
                    }
                }
                
                if (items.length === 0 && (fullData as any).description) {
                    items = [{
                        request_content: (fullData as any).description,
                        technical_solution: (fullData as any).cause || '',
                        request_notes: ''
                    }];
                }

                // Capture Template Helper
                const captureTemplate = async (type: 'BM01' | 'BM02', props: any) => {
                    setExportItem({ type, props })
                    await new Promise(resolve => setTimeout(resolve, 300))

                    const element = document.getElementById('hidden-export-container')
                    if (element && element.firstElementChild) {
                        const canvas = await html2canvas(element.firstElementChild as HTMLElement, {
                            scale: 1.5,
                            useCORS: true,
                            backgroundColor: '#ffffff',
                            logging: false
                        } as any)
                        const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'))
                        if (blob) folder.file(`${type}.png`, blob)
                    }
                    setExportItem(null)
                }

                // 2. BM02
                const machine = (fullData as any).machines || {}
                const dept = (machine.department || machine.project_name || '').toString()
                
                // Detect entity
                const rawProject = (fullData as any).project_name || machine.project_name || "";
                const detectedEntity = rawProject.toUpperCase().includes("VINALPHA") ? "VINALPHA" : "VINCONS";

                const leaderInfo = getSigner(dept, "Cht / Trưởng ca / Đội trưởng", detectedEntity)
                const repairLeader = getSigner(dept, "Tổ trưởng / Trưởng ca sửa chữa", detectedEntity)
                const warehouseKeeper = getSigner(dept, "Thủ kho", detectedEntity)

                const dateObj = new Date(fullData.created_at || (fullData as any).entry_time || fullData.date)
                const completionDate = (fullData as any).completion_time || fullData.completed_date

                await captureTemplate('BM02', {
                    data: fullData,
                    machine,
                    items,
                    id: repair.id,
                    dateObj,
                    completionDate,
                    leaderInfo,
                    repairLeader,
                    materialTicket
                })

                // 3. BM01
                await captureTemplate('BM01', {
                    data: fullData,
                    machine,
                    items: materialTicket?.material_ticket_items || [],
                    materialTicket: materialTicket || null,
                    dateObj: materialTicket?.created_at ? new Date(materialTicket.created_at) : dateObj,
                    leaderInfo,
                    repairLeader,
                    warehouseKeeper
                })
            }

            setExportProgress('Đang nén file Zip...')
            const content = await zip.generateAsync({ type: "blob" }, (metadata) => {
                setExportProgress(`Đang nén: ${metadata.percent.toFixed(0)}%`)
            })

            const link = document.createElement('a')
            link.href = URL.createObjectURL(content)
            link.download = `Export_Images_${new Date().toISOString().slice(0, 10)}.zip`
            link.click()

        } catch (err) {
            console.error("Export zip failed:", err)
            alert("Lỗi khi xuất file Zip. Vui lòng thử lại.")
        } finally {
            setIsExporting(false)
            setExportItem(null)
            setExportProgress('')
        }
    }

    const handleExportImage = async (selectedIds: string[], filteredRepairs: any[], getSigner: any) => {
        if (selectedIds.length > 0) {
            await handleExportZip(selectedIds, filteredRepairs, getSigner)
            return
        }

        const element = document.getElementById('repair-table-container')
        if (element) {
            // Logic to handle hiding rows is slightly coupled with UI. 
            // Ideally we shouldn't manipulate DOM directly from hook, but for this quick refactor we'll keep it simple
            // or assume caller handles it? 
            // Let's copy logic but be careful. 
            // Actually exporting visual table image is inherently UI coupled.
            // We'll keep the logic here.

            try {
                const canvas = await html2canvas(element, {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: '#ffffff'
                } as any)

                const image = canvas.toDataURL("image/png")
                const link = document.createElement('a')
                link.href = image
                link.download = `NhatKySuaChua-${new Date().toISOString().split('T')[0]}.png`
                link.click()
            } catch (err) {
                console.error("Export image failed:", err)
                alert("Lỗi khi xuất ảnh. Vui lòng thử lại.")
            }
        }
    }

    return {
        isExporting,
        exportProgress,
        exportItem,
        handleExportExcel,
        handleExportZip,
        handleExportImage,
        handleExportPdf
    }
}
