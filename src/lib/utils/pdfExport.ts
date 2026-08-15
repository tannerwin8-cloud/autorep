import jsPDF from 'jspdf'
import 'jspdf-autotable'

// Font loading helper
const loadFont = async (pdf: jsPDF, name: string, weight: string, style: string, url: string) => {
    try {
        const res = await fetch(url)
        const buffer = await res.arrayBuffer()
        const bytes = new Uint8Array(buffer)
        let binary = ''
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i])
        }
        const b64 = window.btoa(binary)
        const filename = `${name}-${weight}-${style}.ttf`
        pdf.addFileToVFS(filename, b64)
        pdf.addFont(filename, name, style, weight === 'bold' ? 700 : 400)
    } catch (e) {
        console.error("Failed to load font:", url, e)
    }
}

export const setupPdfFonts = async (pdf: jsPDF) => {
    await Promise.all([
        loadFont(pdf, 'Tinos', 'normal', 'normal', 'https://raw.githubusercontent.com/google/fonts/main/ofl/tinos/Tinos-Regular.ttf'),
        loadFont(pdf, 'Tinos', 'bold', 'normal', 'https://raw.githubusercontent.com/google/fonts/main/ofl/tinos/Tinos-Bold.ttf'),
        loadFont(pdf, 'Tinos', 'normal', 'italic', 'https://raw.githubusercontent.com/google/fonts/main/ofl/tinos/Tinos-Italic.ttf'),
        loadFont(pdf, 'Tinos', 'bold', 'italic', 'https://raw.githubusercontent.com/google/fonts/main/ofl/tinos/Tinos-BoldItalic.ttf')
    ])
    pdf.setFont('Tinos')
}

// Helper to draw text with specific styles
const drawText = (pdf: jsPDF, text: string, x: number, y: number, size: number, style: 'normal'|'bold'|'italic'|'bolditalic' = 'normal', align: 'left'|'center'|'right' = 'left') => {
    pdf.setFontSize(size)
    pdf.setFont('Tinos', style)
    pdf.text(text, x, y, { align })
}

const getImageBase64 = async (url: string): Promise<string | null> => {
    if (!url) return null;
    if (url.startsWith('data:image')) return url;
    try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob.type.startsWith('image/')) return null;
        
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
        });
    } catch (e) {
        return null;
    }
}

const getPdfImageBase64 = async (url: string): Promise<string | null> => {
    if (!url) return null;
    return new Promise((resolve) => {
        const img = new window.Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(null);
            ctx.drawImage(img, 0, 0);
            
            // For logo_vincons.png, we historically made it black. For others, keep colors.
            if (url.includes('logo_vincons.png')) {
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imageData.data;
                for (let i = 0; i < data.length; i += 4) {
                    if (data[i + 3] > 0) {
                        data[i] = 0;     // red
                        data[i + 1] = 0; // green
                        data[i + 2] = 0; // blue
                    }
                }
                ctx.putImageData(imageData, 0, 0);
            }
            
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = async () => {
            const b64 = await getImageBase64(url);
            resolve(b64);
        };
        img.src = url;
    });
}

export const drawBM02 = async (pdf: jsPDF, data: any, machine: any, items: any[], id: string, dateObj: Date, completionDate: string, leaderInfo: any, repairLeader: any, materialTicket: any, detectedEntity: string = "VINCONS", logoUrlOverride?: string, config?: any) => {
    // 1. Header
    const isVinalpha = detectedEntity === "VINALPHA"
    const logoUrl = logoUrlOverride || window.location.origin + '/logo_vincons.png'
    const logoB64 = await getPdfImageBase64(logoUrl)
    if (logoB64) {
        pdf.addImage(logoB64, 'PNG', 15, 8, isVinalpha ? 24 : 16, 16)
    }

    if (isVinalpha) {
        drawText(pdf, "CÔNG TY CỔ PHẦN", 60, 10, 8, 'bold', 'center')
        drawText(pdf, "TẬP ĐOÀN VINALPHA", 60, 14, 8, 'bold', 'center')
    } else {
        drawText(pdf, "CÔNG TY CỔ PHẦN PHÁT TRIỂN", 60, 10, 8, 'bold', 'center')
        drawText(pdf, "VÀ ĐẦU TƯ XÂY DỰNG VINCONS", 60, 14, 8, 'bold', 'center')
    }
    pdf.line(40, 15, 80, 15)
    drawText(pdf, "PHÒNG KỸ THUẬT SỬA CHỮA", 60, 19, 8, 'bold', 'center')

    drawText(pdf, "ĐỀ NGHỊ SỬA CHỮA/ BẢO DƯỠNG", 148.5, 14, 12, 'bold', 'center')
    drawText(pdf, `Ngày ${dateObj.getDate().toString().padStart(2, '0')} tháng ${dateObj.getMonth() + 1} năm ${dateObj.getFullYear()}`, 148.5, 19, 10, 'italic', 'center')

    drawText(pdf, "BM02-ĐNSCNT", 282, 10, 8, 'bold', 'right')
    drawText(pdf, "Số Phiếu ĐNSC: .............................", 282, 15, 8, 'italic', 'right')
    drawText(pdf, `Số Phiếu ĐNCVT: ${materialTicket?.ticket_code || '.............................'}`, 282, 20, 8, 'italic', 'right')

    // 2. Info Box via autoTable
    const timeIn = `${dateObj.getHours().toString().padStart(2, '0')} giờ ${dateObj.getMinutes().toString().padStart(2, '0')} phút`
    
    ;(pdf as any).autoTable({
        startY: 23,
        body: [
            [`Thời gian vào xưởng: ${timeIn}`, `Bộ Phận: ${machine.department || machine.project_name || '...................'}`],
            [`Thời gian dự kiến hoàn thành: ......... Giờ ......... phút\nDự kiến hoàn thành ngày: ......... tháng ......... năm 202...`, `Số giờ HĐ: ${data.odo_hours || data.hours_at_repair || '.........'}          Số km HĐ: ${data.odo_km || data.current_km || '.........'}`],
            [`Tên thiết bị: ............................................................`, `Logo: ${machine.code || '.........'}      Biển số: ${machine.plate_number || '.........'}`]
        ],
        theme: 'grid',
        styles: { font: 'Tinos', fontSize: 10, textColor: 0, lineColor: 0, lineWidth: 0.3, fontStyle: 'bold', valign: 'middle', cellPadding: 1, minCellHeight: 7 },
        columnStyles: {
            0: { cellWidth: 120 },
            1: { cellWidth: 147 }
        },
        margin: { left: 15, right: 15, bottom: 5 }
    })

    // 3. Table 1
    const table1Body = items?.slice(0, 5).map((item, i) => [
        (i + 1).toString(),
        item.request_content,
        item.technical_solution || '',
        item.request_notes || ''
    ]) || []
    while (table1Body.length < 5) table1Body.push([(table1Body.length + 1).toString(), '', '', ''])

    ;(pdf as any).autoTable({
        startY: (pdf as any).lastAutoTable.finalY + 1,
        head: [['STT', 'NỘI DUNG ĐỀ XUẤT SỬA CHỮA/THAY THẾ', 'PHƯƠNG ÁN SC', 'GHI CHÚ']],
        body: table1Body,
        theme: 'grid',
        styles: { font: 'Tinos', fontSize: 10, textColor: 0, lineColor: 0, lineWidth: 0.3, minCellHeight: 7, cellPadding: 1 },
        headStyles: { fillColor: [226, 239, 218], textColor: 0, fontStyle: 'bold', halign: 'center', valign: 'middle' },
        columnStyles: {
            0: { halign: 'center', cellWidth: 15, fontStyle: 'bold' },
            1: { cellWidth: 120 },
            2: { cellWidth: 80 },
            3: { cellWidth: 52 }
        },
        margin: { left: 15, right: 15, bottom: 5 }
    })

    let currentY = (pdf as any).lastAutoTable.finalY + 4

    // 4. Signatures 1
    const centers1 = [60, 148.5, 237]
    drawText(pdf, "Nv vận hành", centers1[0], currentY, 10, 'bold', 'center')
    drawText(pdf, "(Ký, ghi rõ họ và tên)", centers1[0], currentY + 4, 9, 'italic', 'center')
    
    drawText(pdf, "Cht / Trưởng ca / Đội trưởng vận hành", centers1[1], currentY, 10, 'bold', 'center')
    drawText(pdf, "(Ký, ghi rõ họ và tên)", centers1[1], currentY + 4, 9, 'italic', 'center')
    
    drawText(pdf, "Tổ trưởng / Trưởng ca sửa chữa", centers1[2], currentY, 10, 'bold', 'center')
    drawText(pdf, "(Ký, ghi rõ họ và tên)", centers1[2], currentY + 4, 9, 'italic', 'center')

    const renderSig = async (url: string, x: number, y: number) => {
        const b64 = await getImageBase64(url)
        if (b64) {
            let format = 'PNG'
            if (b64.startsWith('data:image/jpeg') || b64.startsWith('data:image/jpg')) format = 'JPEG'
            else if (b64.startsWith('data:image/webp')) format = 'WEBP'
            pdf.addImage(b64, format, x - 12.5, y, 25, 12.5)
        }
    }

    if (!config?.hide_signature && (data.signature_requester || data.signature_url)) await renderSig(data.signature_requester || data.signature_url, centers1[0], currentY + 5)
    if (!(config?.signer_overrides?.[leaderInfo?.id]?.hide_signature ?? config?.hide_signature) && leaderInfo?.sign) await renderSig(leaderInfo.sign, centers1[1], currentY + 5)
    if (!(config?.signer_overrides?.[repairLeader?.id]?.hide_signature ?? config?.hide_signature) && repairLeader?.sign) await renderSig(repairLeader.sign, centers1[2], currentY + 5)

    currentY += 20
    drawText(pdf, !config?.hide_name ? (data.operator_name || '....................') : '....................', centers1[0], currentY, 10, 'bold', 'center')
    drawText(pdf, !(config?.signer_overrides?.[leaderInfo?.id]?.hide_name ?? config?.hide_name) ? (leaderInfo?.name || '....................') : '....................', centers1[1], currentY, 10, 'bold', 'center')
    drawText(pdf, !(config?.signer_overrides?.[repairLeader?.id]?.hide_name ?? config?.hide_name) ? (repairLeader?.name || '....................') : '....................', centers1[2], currentY, 10, 'bold', 'center')

    // 5. Section 2: Acceptance
    currentY += 8
    drawText(pdf, "NGHIỆM THU & BÀN GIAO SAU SỬA CHỮA, BẢO DƯỠNG", 148.5, currentY, 12, 'bold', 'center')
    currentY += 5
    
    const cDate = completionDate ? new Date(completionDate) : null;
    drawText(pdf, `Thời gian ra xưởng: ${cDate ? cDate.getHours().toString().padStart(2, '0') : '....'} giờ ${cDate ? cDate.getMinutes().toString().padStart(2, '0') : '....'} phút, Ngày ${cDate ? cDate.getDate().toString().padStart(2, '0') : '....'} tháng ${cDate ? (cDate.getMonth()+1).toString().padStart(2, '0') : '....'} năm ${cDate ? cDate.getFullYear() : '202...'}`, 148.5, currentY, 10, 'italic', 'center')

    currentY += 2

    const table2Body = items?.slice(0, 5).map((item, i) => [
        (i + 1).toString(),
        item.technical_solution || '',
        item.technical_solution ? 'Đạt' : '',
        ''
    ]) || []
    while (table2Body.length < 5) table2Body.push([(table2Body.length + 1).toString(), '', '', ''])

    ;(pdf as any).autoTable({
        startY: currentY,
        head: [['STT', 'NỘI DUNG CÔNG VIỆC THỰC HIỆN / KẾT QUẢ', 'NGHIỆM THU', 'GHI CHÚ']],
        body: table2Body,
        theme: 'grid',
        styles: { font: 'Tinos', fontSize: 10, textColor: 0, lineColor: 0, lineWidth: 0.3, minCellHeight: 7, cellPadding: 1 },
        headStyles: { fillColor: [226, 239, 218], textColor: 0, fontStyle: 'bold', halign: 'center', valign: 'middle' },
        columnStyles: {
            0: { halign: 'center', cellWidth: 15, fontStyle: 'bold' },
            1: { cellWidth: 130 },
            2: { halign: 'center', cellWidth: 60, fontStyle: 'bold' },
            3: { cellWidth: 62 }
        },
        margin: { left: 15, right: 15, bottom: 5 }
    })

    currentY = (pdf as any).lastAutoTable.finalY + 4

    // 6. Signatures 2
    drawText(pdf, "Trưởng ca / Đội trưởng / Nv vận hành", centers1[0], currentY, 10, 'bold', 'center')
    drawText(pdf, "(Ký, ghi rõ họ và tên)", centers1[0], currentY + 4, 9, 'italic', 'center')
    
    drawText(pdf, "Nv sửa chữa", centers1[1], currentY, 10, 'bold', 'center')
    drawText(pdf, "(Ký, ghi rõ họ và tên)", centers1[1], currentY + 4, 9, 'italic', 'center')
    
    drawText(pdf, "Tổ trưởng / Trưởng ca KTSC / KTBD", centers1[2], currentY, 10, 'bold', 'center')
    drawText(pdf, "(Ký, ghi rõ họ và tên)", centers1[2], currentY + 4, 9, 'italic', 'center')

    if (!config?.hide_signature && (data.signature_requester || data.signature_url)) await renderSig(data.signature_requester || data.signature_url, centers1[0], currentY + 5)
    if (!(config?.signer_overrides?.[repairLeader?.id]?.hide_signature ?? config?.hide_signature) && repairLeader?.sign) await renderSig(repairLeader.sign, centers1[2], currentY + 5)

    currentY += 20
    drawText(pdf, !config?.hide_name ? (data.operator_name || '....................') : '....................', centers1[0], currentY, 10, 'bold', 'center')
    drawText(pdf, !config?.hide_name ? (data.repair_team || '....................') : '....................', centers1[1], currentY, 10, 'bold', 'center')
    drawText(pdf, !(config?.signer_overrides?.[repairLeader?.id]?.hide_name ?? config?.hide_name) ? (repairLeader?.name || '....................') : '....................', centers1[2], currentY, 10, 'bold', 'center')

    drawText(pdf, `Ref: ${id.slice(0, 12)} | Print date: ${new Date().toLocaleDateString('vi-VN')}`, 282, 205, 7, 'italic', 'right')
}


export const drawBM01 = async (pdf: jsPDF, data: any, machine: any, items: any[], materialTicket: any, dateObj: Date, leaderInfo: any, repairLeader: any, warehouseKeeper: any, detectedEntity: string = "VINCONS", logoUrlOverride?: string, config?: any) => {
    // 1. Header
    const isVinalpha = detectedEntity === "VINALPHA"
    const logoUrl = logoUrlOverride || window.location.origin + '/logo_vincons.png'
    const logoB64 = await getPdfImageBase64(logoUrl)
    if (logoB64) {
        pdf.addImage(logoB64, 'PNG', 15, 12, isVinalpha ? 27 : 18, 18)
    }

    if (isVinalpha) {
        drawText(pdf, "CÔNG TY CỔ PHẦN", 60, 16, 9, 'bold', 'center')
        drawText(pdf, "TẬP ĐOÀN VINALPHA", 60, 20, 9, 'bold', 'center')
    } else {
        drawText(pdf, "CÔNG TY CỔ PHẦN PHÁT TRIỂN", 60, 16, 9, 'bold', 'center')
        drawText(pdf, "VÀ ĐẦU TƯ XÂY DỰNG VINCONS", 60, 20, 9, 'bold', 'center')
    }
    pdf.line(40, 22, 80, 22)
    drawText(pdf, "PHÒNG KỸ THUẬT SỬA CHỮA", 60, 27, 9, 'bold', 'center')

    drawText(pdf, "ĐỀ NGHỊ CẤP VẬT TƯ SỬA CHỮA & BẢO DƯỠNG", 148.5, 20, 14, 'bold', 'center')
    drawText(pdf, `Ngày ${dateObj.getDate().toString().padStart(2, '0')} tháng ${dateObj.getMonth() + 1} năm ${dateObj.getFullYear()}`, 148.5, 26, 11, 'italic', 'center')
    drawText(pdf, "Số Phiếu ĐNCVT:...........................................", 148.5, 32, 10, 'normal', 'center')

    drawText(pdf, "BM01-ĐNCVT", 282, 16, 9, 'bold', 'right')
    drawText(pdf, "DA: HN - Cổ Loa", 282, 22, 9, 'bolditalic', 'right')

    // 2. Info Box via autoTable
    ;(pdf as any).autoTable({
        startY: 36,
        body: [
            [
                { content: `Họ và tên người nhận hàng:  ${data.operator_name || materialTicket?.receiver_name || ''}`, colSpan: 2 },
                { content: `BP sử dụng :  ${machine.department || machine.project_name || '...........................................'}`, colSpan: 1 },
                { content: `Logo:  ${machine.code || '..........'}`, colSpan: 1 },
                { content: `Biển số :  ...................`, colSpan: 1 }
            ],
            [
                { content: `Số KM :  ${data.current_km || data.odo_km || '..........'}`, colSpan: 1 },
                { content: `Số giờ HĐ :  ${data.hours_at_repair || data.odo_hours || '..........'}`, colSpan: 1 },
                { content: `Tên thiết bị:  ........................................................`, colSpan: 1 },
                { content: `Lý do xuất kho:  ${data?.repair_ticket_items?.map((i: any) => i.request_content).filter(Boolean).join(', ') || materialTicket?.export_reason || '...........................................'}`, colSpan: 2 }
            ]
        ],
        theme: 'grid',
        styles: { font: 'Tinos', fontSize: 10, textColor: 0, lineColor: 0, lineWidth: 0.3, fontStyle: 'bold', valign: 'middle' },
        columnStyles: {
            0: { cellWidth: 40 },
            1: { cellWidth: 40 },
            2: { cellWidth: 77 },
            3: { cellWidth: 40 },
            4: { cellWidth: 70 }
        },
        margin: { left: 15, right: 15 }
    })

    // 3. Main Table
    const tableData = []
    for (let i = 0; i < Math.max(10, items?.length || 0); i++) {
        const item = items?.[i]
        tableData.push([
            i + 1,
            item ? item.material_name : '',
            '', // Leave MÃ VẬT TƯ empty to match web template
            item ? item.unit || 'Cái' : '',
            item ? item.quantity_requested : '',
            item ? (item.quantity_issued ?? 0) : '',
            item ? (item.quantity_recovered ?? item.quantity_returned ?? 0) : '',
            item ? `${item.material_code || ''} ${item.notes ? `- ${item.notes}` : ''}`.trim() : ''
        ])
    }

    ;(pdf as any).autoTable({
        startY: (pdf as any).lastAutoTable.finalY,
        head: [['STT', 'TÊN VẬT TƯ SỬA CHỮA', 'MÃ VẬT TƯ', 'ĐVT', 'ĐỀ NGHỊ', 'THỰC\nXUẤT', 'THU HỒI', 'GHI CHÚ']],
        body: tableData,
        theme: 'grid',
        styles: { font: 'Tinos', fontSize: 10, textColor: 0, lineColor: 0, lineWidth: 0.3, minCellHeight: 8 },
        headStyles: { fillColor: [226, 239, 218], textColor: 0, fontStyle: 'bold', halign: 'center', valign: 'middle' },
        columnStyles: {
            0: { halign: 'center', cellWidth: 12 },
            1: { cellWidth: 105, fontStyle: 'bold' },
            2: { cellWidth: 35, halign: 'center' },
            3: { cellWidth: 15, halign: 'center' },
            4: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
            5: { cellWidth: 25, halign: 'center', textColor: [29, 78, 216], fontStyle: 'bold' }, // Blue
            6: { cellWidth: 25, halign: 'center', textColor: [194, 65, 12], fontStyle: 'bold' }, // Red
            7: { cellWidth: 30 }
        },
        margin: { left: 15, right: 15 }
    })

    const currentY = (pdf as any).lastAutoTable.finalY + 10

    // 4. Signatures
    const sigHeaders = [
        "Nv vận hành",
        "Tổ trưởng/ trưởng ca QLTB / vận\nhành",
        "Thủ kho",
        "Nv sửa chữa",
        "Tổ trưởng / trưởng ca"
    ]
    const centers = [41, 95, 148.5, 202, 255]

    sigHeaders.forEach((h, i) => {
        drawText(pdf, h, centers[i], currentY, 10, 'bold', 'center')
        drawText(pdf, "(Ký, ghi rõ họ và tên)", centers[i], currentY + 8, 9, 'italic', 'center')
    })

    const renderSig = async (url: string, x: number, y: number) => {
        const b64 = await getImageBase64(url)
        if (b64) {
            let format = 'PNG'
            if (b64.startsWith('data:image/jpeg') || b64.startsWith('data:image/jpg')) format = 'JPEG'
            else if (b64.startsWith('data:image/webp')) format = 'WEBP'
            pdf.addImage(b64, format, x - 15, y, 30, 15)
        }
    }

    if (!config?.hide_signature && (data.signature_requester || data.signature_url)) await renderSig(data.signature_requester || data.signature_url, centers[0], currentY + 12)
    if (!(config?.signer_overrides?.[leaderInfo?.id]?.hide_signature ?? config?.hide_signature) && leaderInfo?.sign) await renderSig(leaderInfo.sign, centers[1], currentY + 12)
    if (!(config?.signer_overrides?.[warehouseKeeper?.id]?.hide_signature ?? config?.hide_signature) && warehouseKeeper?.sign) await renderSig(warehouseKeeper.sign, centers[2], currentY + 12)
    if (!(config?.signer_overrides?.[repairLeader?.id]?.hide_signature ?? config?.hide_signature) && repairLeader?.sign) await renderSig(repairLeader.sign, centers[4], currentY + 12)

    const finalY = currentY + 30
    drawText(pdf, !config?.hide_name ? (data.operator_name || '....................') : '....................', centers[0], finalY, 10, 'bold', 'center')
    drawText(pdf, !(config?.signer_overrides?.[leaderInfo?.id]?.hide_name ?? config?.hide_name) ? (leaderInfo?.name || '....................') : '....................', centers[1], finalY, 10, 'bold', 'center')
    drawText(pdf, !(config?.signer_overrides?.[warehouseKeeper?.id]?.hide_name ?? config?.hide_name) ? (data.warehouse_keeper || warehouseKeeper?.name || '....................') : '....................', centers[2], finalY, 10, 'bold', 'center')
    drawText(pdf, !config?.hide_name ? (data.repair_team || '....................') : '....................', centers[3], finalY, 10, 'bold', 'center')
    drawText(pdf, !(config?.signer_overrides?.[repairLeader?.id]?.hide_name ?? config?.hide_name) ? (repairLeader?.name || '....................') : '....................', centers[4], finalY, 10, 'bold', 'center')
}
