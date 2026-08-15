import * as XLSX from 'xlsx';

export interface ComparisonData {
    vehicleCode: string;
    vehicleName?: string;
    ctmsHours: number;
    vinconsHours: number;
    difference: number;
    lastUpdated: string;
    status: 'match' | 'mismatch' | 'missing_ctms' | 'missing_vincons';
}

/**
 * Export CTMS comparison data to Excel
 */
export function exportComparisonToExcel(data: ComparisonData[], filename?: string) {
    // Prepare worksheet data
    const wsData = [
        // Header row
        ['Mã xe', 'Tên xe', 'Giờ CTMS', 'Giờ Vincons', 'Chênh lệch', 'Cập nhật lần cuối', 'Trạng thái'],
        // Data rows
        ...data.map(item => [
            item.vehicleCode,
            item.vehicleName || '',
            item.ctmsHours,
            item.vinconsHours,
            item.difference,
            item.lastUpdated,
            getStatusLabel(item.status)
        ])
    ];

    // Add summary row
    const totalCtms = data.reduce((sum, item) => sum + item.ctmsHours, 0);
    const totalVincons = data.reduce((sum, item) => sum + item.vinconsHours, 0);
    const totalDiff = totalCtms - totalVincons;

    wsData.push([
        'TỔNG CỘNG',
        '',
        totalCtms,
        totalVincons,
        totalDiff,
        '',
        ''
    ]);

    // Create worksheet
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Set column widths
    ws['!cols'] = [
        { wch: 12 },  // Mã xe
        { wch: 30 },  // Tên xe
        { wch: 12 },  // Giờ CTMS
        { wch: 12 },  // Giờ Vincons
        { wch: 12 },  // Chênh lệch
        { wch: 20 },  // Cập nhật
        { wch: 20 },  // Trạng thái
    ];

    // Style header row
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col });
        if (!ws[cellAddress]) continue;
        ws[cellAddress].s = {
            font: { bold: true },
            fill: { fgColor: { rgb: "4F81BD" } },
            alignment: { horizontal: "center" }
        };
    }

    // Create workbook
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Đối soát CTMS');

    // Generate filename
    const date = new Date().toISOString().split('T')[0];
    const finalFilename = filename || `CTMS_Comparison_${date}.xlsx`;

    // Download
    XLSX.writeFile(wb, finalFilename);
}

function getStatusLabel(status: ComparisonData['status']): string {
    switch (status) {
        case 'match':
            return '✓ Khớp';
        case 'mismatch':
            return '⚠ Chênh lệch';
        case 'missing_ctms':
            return '✗ Thiếu dữ liệu CTMS';
        case 'missing_vincons':
            return '✗ Thiếu dữ liệu Vincons';
        default:
            return 'Không xác định';
    }
}

/**
 * Export detailed history to Excel with multiple sheets
 */
export function exportDetailedHistory(
    ctmsData: any[],
    vinconsData: any[],
    vehicleCode: string,
    filename?: string
) {
    const wb = XLSX.utils.book_new();

    // Sheet 1: CTMS Data
    if (ctmsData && ctmsData.length > 0) {
        const ctmsWsData = [
            ['Ngày', 'Giờ máy', 'Ghi chú'],
            ...ctmsData.map(item => [
                item.Date || '',
                item.TotalTime || item.WorkingTime || '0',
                'Từ GPS CTMS'
            ])
        ];
        const ctmsWs = XLSX.utils.aoa_to_sheet(ctmsWsData);
        XLSX.utils.book_append_sheet(wb, ctmsWs, 'CTMS');
    }

    // Sheet 2: Vincons Data
    if (vinconsData && vinconsData.length > 0) {
        const vinconsWsData = [
            ['Ngày', 'Giờ cộng', 'ODO KM', 'Ghi chú'],
            ...vinconsData.map(item => [
                item.date || '',
                item.hours_added || 0,
                item.odo_km || '',
                item.note || ''
            ])
        ];
        const vinconsWs = XLSX.utils.aoa_to_sheet(vinconsWsData);
        XLSX.utils.book_append_sheet(wb, vinconsWs, 'Vincons');
    }

    // Generate filename
    const date = new Date().toISOString().split('T')[0];
    const finalFilename = filename || `CTMS_History_${vehicleCode}_${date}.xlsx`;

    // Download
    XLSX.writeFile(wb, finalFilename);
}
