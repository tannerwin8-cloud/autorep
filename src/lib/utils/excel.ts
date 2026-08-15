"use client"

import * as XLSX from 'xlsx'
import { format } from 'date-fns'

export interface ExcelColumn {
    header: string
    key: string
    width?: number
}

export interface ExcelSheet {
    name: string
    data: any[]
    columns: ExcelColumn[]
    title?: string // Add a custom title for the sheet header
}

/**
 * Advanced Excel Export Utility
 * Features: Multi-sheet, Auto-width, Company Headers, Professional Formatting
 */
export function exportToExcel(sheets: ExcelSheet[], fileName: string) {
    const wb = XLSX.utils.book_new()

    // Company Header Info
    const companyHeader = [
        ["CÔNG TY CỔ PHẦN ĐẦU TƯ XÂY DỰNG VINCONS"],
        ["Phòng Thiết bị - Vật tư"],
        [`Ngày xuất báo cáo: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`],
        [] // Empty row
    ]

    sheets.forEach(sheet => {
        // Create worksheet with company header first
        const wsData = [...companyHeader]
        
        // Add Sheet Title if provided
        if (sheet.title) {
            wsData.push([sheet.title.toUpperCase()])
            wsData.push([]) // spacer
        }

        // Add Table Headers
        wsData.push(sheet.columns.map(c => c.header))

        // Add Data Rows
        sheet.data.forEach(item => {
            const row = sheet.columns.map(col => {
                const value = item[col.key]
                return value !== undefined ? value : '-'
            })
            wsData.push(row)
        })

        const ws = XLSX.utils.aoa_to_sheet(wsData)

        // Auto-calculate column widths
        const colWidths = sheet.columns.map(col => {
            // Find max length in this column (header vs data)
            const headerLen = col.header.length || 10
            const maxDataLen = sheet.data.reduce((max, item) => {
                const val = String(item[col.key] || '')
                return Math.max(max, val.length)
            }, 0)
            return { wch: Math.max(col.width || 10, headerLen, maxDataLen) + 2 }
        })
        ws['!cols'] = colWidths

        // Optional: Simple Merges for Headers (A1:E1 etc, if we want to be fancy)
        // Note: XLSX community edition supports basic merge objects
        if (!ws['!merges']) ws['!merges'] = []
        ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }) // Merge Company Name
        ws['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 5 } }) // Merge Department name

        XLSX.utils.book_append_sheet(wb, ws, sheet.name)
    })

    // Write file
    XLSX.writeFile(wb, `${fileName}_${format(new Date(), 'yyMMdd_HHmm')}.xlsx`)
}

export function exportTaskAssignmentExcel(task: any) {
    const wb = XLSX.utils.book_new()
    
    // Parse Dates
    const createdAt = task.createdAt ? new Date(task.createdAt) : new Date()
    const deadline = task.deadline ? new Date(task.deadline) : new Date()

    // 10 columns: A -> J
    const wsData = [
        ["PHIẾU GIAO VIỆC / THEO DÕI CÔNG VIỆC HÀNG TUẦN", "", "", "", "", "", "", "", "", ""],
        ["( Người giao việc - người nhận việc )", "", "", "", "", "", "", "", "", ""],
        [`Ngày ${format(createdAt, 'dd')} tháng ${format(createdAt, 'MM')} năm ${format(createdAt, 'yyyy')}`, "", "", "", "", "", "", "", "", ""],
        ["", "", "", "", "", "", "", "", "", ""],
        [`Dự án: ${task.machineCode ? `Xử lý sự cố máy ${task.machineCode}` : '.......................................'}`, "", "", "", "", "", "", "", "", ""],
        ["Họ tên người giao việc:", task.assignerName || "..............................", "Chức danh:", task.assignerRole || "..............................", "", "", "", "Mã nhân viên :", "....................", ""],
        ["Họ tên người nhận việc:", task.assigneeName || "..............................", "Chức danh:", task.assigneeRole || "..............................", "", "", "", "Mã nhân viên :", "....................", ""],
        ["TT", "NỘI DUNG CÔNG VIỆC", "", "", "", "", "", "", "", ""],
        ["TT", "Ngày giao việc", "Nội dung công việc hàng ngày", "Nội dung công việc phát sinh", "Người thực hiện", "Thời gian", "Tình trạng", "Đề xuất/Kiến nghị(Chỉ ghi khi có vấn đề hoặc cần hỗ trợ)", "Ký Tên(Người Giao việc)", "Ký tên(Người nhận việc)"],
        [
            1, 
            format(createdAt, 'dd/MM/yyyy'), 
            task.title || "", 
            task.description || task.repairIssue || "", 
            task.assigneeName || task.assigneeRole || "", 
            format(deadline, 'dd/MM/yyyy'), 
            task.status === 'completed' ? 'Hoàn thành' : task.status === 'in_progress' ? 'Đang thực hiện' : 'Chưa thực hiện',
            "", 
            "", 
            ""
        ]
    ]

    // Add empty rows for manual input
    for (let i = 2; i <= 10; i++) {
        wsData.push([i, "", "", "", "", "", "", "", "", ""])
    }

    const ws = XLSX.utils.aoa_to_sheet(wsData)

    // Merge Cells
    if (!ws['!merges']) ws['!merges'] = []
    
    // Header merges
    ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 9 } }) // Title
    ws['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 9 } }) // Subtitle
    ws['!merges'].push({ s: { r: 2, c: 0 }, e: { r: 2, c: 9 } }) // Date
    ws['!merges'].push({ s: { r: 4, c: 0 }, e: { r: 4, c: 2 } }) // Project
    
    // "Nội dung công việc" header merge
    ws['!merges'].push({ s: { r: 7, c: 1 }, e: { r: 7, c: 9 } }) 

    // Adjust column widths
    ws['!cols'] = [
        { wch: 5 },   // TT
        { wch: 15 },  // Ngày giao việc
        { wch: 30 },  // Nội dung hàng ngày
        { wch: 30 },  // Nội dung phát sinh
        { wch: 20 },  // Người thực hiện
        { wch: 15 },  // Thời gian
        { wch: 15 },  // Tình trạng
        { wch: 25 },  // Đề xuất
        { wch: 20 },  // Ký tên giao
        { wch: 20 }   // Ký tên nhận
    ]

    XLSX.utils.book_append_sheet(wb, ws, "Phieu_Giao_Viec")
    XLSX.writeFile(wb, `Phieu_Giao_Viec_${task.title ? task.title.substring(0,20) : 'New'}.xlsx`)
}

export function exportRepairToTaskAssignmentExcel(repair: any) {
    const wb = XLSX.utils.book_new()
    
    // Parse Dates
    const createdAt = repair.date ? new Date(repair.date) : new Date()

    // Map fields
    const machineCode = repair.machine_code || ""
    const projectName = repair.machines?.project_name || repair.machines?.department || machineCode || '.......................................'
    
    // Người giao: Trưởng bộ phận thiết bị
    const assignerName = ".............................."
    const assignerRole = ".............................."
    
    // Người thực hiện: repair_team (nhóm SC) hoặc operator_name
    const assigneeName = repair.repair_team || repair.operator_name || ".............................."
    const assigneeRole = "Kỹ thuật viên"

    // 10 columns: A -> J
    const wsData = [
        ["PHIẾU GIAO VIỆC / THEO DÕI CÔNG VIỆC HÀNG TUẦN", "", "", "", "", "", "", "", "", ""],
        ["( Người giao việc - người nhận việc )", "", "", "", "", "", "", "", "", ""],
        [`Ngày ${format(createdAt, 'dd')} tháng ${format(createdAt, 'MM')} năm ${format(createdAt, 'yyyy')}`, "", "", "", "", "", "", "", "", ""],
        ["", "", "", "", "", "", "", "", "", ""],
        [`Dự án: ${projectName}`, "", "", "", "", "", "", "", "", ""],
        ["Họ tên người giao việc:", assignerName, "Chức danh:", assignerRole, "", "", "", "Mã nhân viên :", "....................", ""],
        ["Họ tên người nhận việc:", assigneeName, "Chức danh:", assigneeRole, "", "", "", "Mã nhân viên :", "....................", ""],
        ["TT", "NỘI DUNG CÔNG VIỆC", "", "", "", "", "", "", "", ""],
        ["TT", "Ngày giao việc", "Nội dung công việc hàng ngày", "Nội dung công việc phát sinh", "Người thực hiện", "Thời gian", "Tình trạng", "Đề xuất/Kiến nghị(Chỉ ghi khi có vấn đề hoặc cần hỗ trợ)", "Ký Tên(Người Giao việc)", "Ký tên(Người nhận việc)"],
        [
            1, 
            format(createdAt, 'dd/MM/yyyy'), 
            `Xử lý sự cố thiết bị ${machineCode}`, 
            repair.description || repair.issue || "", 
            assigneeName, 
            format(createdAt, 'dd/MM/yyyy'), 
            repair.status === 'completed' ? 'Hoàn thành' : repair.status === 'pending' ? 'Chưa thực hiện' : 'Đang thực hiện',
            repair.cause || "", 
            "", 
            ""
        ]
    ]

    // Add empty rows for manual input
    for (let i = 2; i <= 10; i++) {
        wsData.push([i, "", "", "", "", "", "", "", "", ""])
    }

    const ws = XLSX.utils.aoa_to_sheet(wsData)

    // Merge Cells
    if (!ws['!merges']) ws['!merges'] = []
    
    // Header merges
    ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 9 } }) // Title
    ws['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 9 } }) // Subtitle
    ws['!merges'].push({ s: { r: 2, c: 0 }, e: { r: 2, c: 9 } }) // Date
    ws['!merges'].push({ s: { r: 4, c: 0 }, e: { r: 4, c: 2 } }) // Project
    
    // "Nội dung công việc" header merge
    ws['!merges'].push({ s: { r: 7, c: 1 }, e: { r: 7, c: 9 } }) 

    // Adjust column widths
    ws['!cols'] = [
        { wch: 5 },   // TT
        { wch: 15 },  // Ngày giao việc
        { wch: 30 },  // Nội dung hàng ngày
        { wch: 30 },  // Nội dung phát sinh
        { wch: 20 },  // Người thực hiện
        { wch: 15 },  // Thời gian
        { wch: 15 },  // Tình trạng
        { wch: 25 },  // Đề xuất
        { wch: 20 },  // Ký tên giao
        { wch: 20 }   // Ký tên nhận
    ]

    XLSX.utils.book_append_sheet(wb, ws, "Phieu_Giao_Viec")
    XLSX.writeFile(wb, `Phieu_Giao_Viec_${machineCode}_${format(new Date(), 'yyMMdd_HHmm')}.xlsx`)
}

export function exportDailyTasksExcel(tasks: any[], date: Date) {
    const wb = XLSX.utils.book_new()
    
    // Group tasks by assignee
    const groupedTasks = tasks.reduce((acc, task) => {
        const key = task.assigneeName || task.assigneeRole || "Chua_Phan_Cong"
        if (!acc[key]) acc[key] = []
        acc[key].push(task)
        return acc
    }, {} as Record<string, any[]>);

    (Object.entries(groupedTasks) as [string, any[]][]).forEach(([assigneeName, assigneeTasks]) => {
        // Prepare data for each assignee
        const assignerName = assigneeTasks[0]?.assignerName || ".............................."
        const assignerRole = assigneeTasks[0]?.assignerRole || ".............................."
        const assigneeRole = assigneeTasks[0]?.assigneeRole || "Kỹ thuật viên"

        const wsData = [
            ["PHIẾU GIAO VIỆC / THEO DÕI CÔNG VIỆC HÀNG TUẦN", "", "", "", "", "", "", "", "", ""],
            ["( Người giao việc - người nhận việc )", "", "", "", "", "", "", "", "", ""],
            [`Ngày ${format(date, 'dd')} tháng ${format(date, 'MM')} năm ${format(date, 'yyyy')}`, "", "", "", "", "", "", "", "", ""],
            ["", "", "", "", "", "", "", "", "", ""],
            ["Dự án: .......................................", "", "", "", "", "", "", "", "", ""],
            ["Họ tên người giao việc:", assignerName, "Chức danh:", assignerRole, "", "", "", "Mã nhân viên :", "....................", ""],
            ["Họ tên người nhận việc:", assigneeName, "Chức danh:", assigneeRole, "", "", "", "Mã nhân viên :", "....................", ""],
            ["TT", "NỘI DUNG CÔNG VIỆC", "", "", "", "", "", "", "", ""],
            ["TT", "Ngày giao việc", "Nội dung công việc hàng ngày", "Nội dung công việc phát sinh", "Người thực hiện", "Thời gian", "Tình trạng", "Đề xuất/Kiến nghị(Chỉ ghi khi có vấn đề hoặc cần hỗ trợ)", "Ký Tên(Người Giao việc)", "Ký tên(Người nhận việc)"]
        ]

        assigneeTasks.forEach((task, index) => {
            const createdAt = task.deadline ? new Date(task.deadline) : new Date()
            wsData.push([
                index + 1,
                format(createdAt, 'dd/MM/yyyy'),
                task.title,
                task.description || "",
                task.assigneeName || task.assigneeRole,
                format(createdAt, 'dd/MM/yyyy'),
                task.status === 'completed' ? 'Hoàn thành' : task.status === 'pending' ? 'Chưa thực hiện' : 'Đang thực hiện',
                "",
                task.signatureUrl ? "(Đã ký số)" : "",
                ""
            ])
        })

        // Pad with empty rows to at least 10 tasks
        const currentLength = assigneeTasks.length
        for (let i = currentLength + 1; i <= Math.max(10, currentLength + 2); i++) {
            wsData.push([i, "", "", "", "", "", "", "", "", ""])
        }

        const ws = XLSX.utils.aoa_to_sheet(wsData)

        if (!ws['!merges']) ws['!merges'] = []
        ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 9 } })
        ws['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 9 } })
        ws['!merges'].push({ s: { r: 2, c: 0 }, e: { r: 2, c: 9 } })
        ws['!merges'].push({ s: { r: 4, c: 0 }, e: { r: 4, c: 2 } })
        ws['!merges'].push({ s: { r: 7, c: 1 }, e: { r: 7, c: 9 } }) 

        ws['!cols'] = [
            { wch: 5 }, { wch: 15 }, { wch: 30 }, { wch: 30 }, { wch: 20 },
            { wch: 15 }, { wch: 15 }, { wch: 25 }, { wch: 20 }, { wch: 20 }
        ]

        // Add sheet for each assignee (sanitize sheet name)
        let sheetName = assigneeName.replace(/[\\/?*[\]]/g, "_").substring(0, 31)
        if (sheetName.length === 0) sheetName = "Tasks"
        XLSX.utils.book_append_sheet(wb, ws, sheetName)
    })

    if (wb.SheetNames.length === 0) {
        // Empty sheet if no tasks
        const ws = XLSX.utils.aoa_to_sheet([["Không có công việc nào trong ngày này."]])
        XLSX.utils.book_append_sheet(wb, ws, "Empty")
    }

    XLSX.writeFile(wb, `Bao_Cao_Giao_Viec_${format(date, 'yyyyMMdd')}.xlsx`)
}

export function exportExternalPurchaseExcel(repair: any, materials: any[]) {
    const wb = XLSX.utils.book_new()
    
    const requestDate = repair.request_date ? new Date(repair.request_date) : new Date()
    const machineCode = repair.machine_code || "................"

    const wsData: any[][] = [
        ["CÔNG TY CỔ PHẦN ĐẦU TƯ XÂY DỰNG VINCONS", "", "", "", "", ""],
        ["PHÒNG THIẾT BỊ VẬT TƯ", "", "", "", "", ""],
        ["", "", "", "", "", ""],
        ["PHIẾU ĐỀ NGHỊ CUNG CẤP VẬT TƯ MUA NGOÀI", "", "", "", "", ""],
        ["", "", "", "", "", ""],
        [`Ngày đề nghị: ${format(requestDate, 'dd/MM/yyyy')}`, "", "", "", "", ""],
        [`Lý do/Hạng mục: Sửa chữa/Bảo dưỡng thiết bị ${machineCode}`, "", "", "", "", ""],
        ["", "", "", "", "", ""],
        ["STT", "Tên vật tư / Phụ tùng", "Mã VT", "ĐVT", "Số lượng", "Ghi chú"]
    ]

    let stt = 1
    materials.forEach(item => {
        // Typically external purchase means we need it but don't have it in stock.
        // We'll export all materials in the ticket for now, or just the ones requested.
        wsData.push([
            stt++,
            item.material_name,
            item.material_code || "",
            item.unit || "Cái",
            item.quantity_requested || 0,
            item.notes || ""
        ])
    })

    // Add empty rows for manual input
    for (let i = 0; i < 5; i++) {
        wsData.push([stt++, "", "", "", "", ""])
    }

    wsData.push(["", "", "", "", "", ""])
    wsData.push(["NGƯỜI ĐỀ NGHỊ", "", "BỘ PHẬN VẬT TƯ", "", "TRƯỞNG PHÒNG THIẾT BỊ", "GIÁM ĐỐC"])

    const ws = XLSX.utils.aoa_to_sheet(wsData)

    if (!ws['!merges']) ws['!merges'] = []
    ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } })
    ws['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 5 } })
    ws['!merges'].push({ s: { r: 3, c: 0 }, e: { r: 3, c: 5 } }) // Title
    ws['!merges'].push({ s: { r: 5, c: 0 }, e: { r: 5, c: 5 } })
    ws['!merges'].push({ s: { r: 6, c: 0 }, e: { r: 6, c: 5 } })
    ws['!merges'].push({ s: { r: wsData.length - 1, c: 4 }, e: { r: wsData.length - 1, c: 5 } })

    ws['!cols'] = [
        { wch: 5 },   // STT
        { wch: 40 },  // Tên VT
        { wch: 15 },  // Mã VT
        { wch: 10 },  // ĐVT
        { wch: 15 },  // Số lượng
        { wch: 30 }   // Ghi chú
    ]

    XLSX.utils.book_append_sheet(wb, ws, "Mua_Ngoai")
    XLSX.writeFile(wb, `Phieu_Mua_Ngoai_${machineCode}_${format(new Date(), 'yyMMdd')}.xlsx`)
}
