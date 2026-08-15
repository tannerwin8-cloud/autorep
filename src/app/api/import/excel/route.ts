import { NextRequest, NextResponse } from 'next/server';
import { ExcelImportService } from '@/lib/excel-import/service';

export async function POST(req: NextRequest) {
    try {
        const formData = (await req.formData()) as any;
        const file = formData.get("file") as File;
        const dateFormat = (formData.get("dateFormat") as string) || 'DDMMYYYY';
        const dryRun = formData.get("dryRun") === "true";

        if (!file) {
            return NextResponse.json(
                { message: "Vui lòng chọn file Excel" },
                { status: 400 }
            );
        }

        // Validate file extension
        const fileName = file.name.toLowerCase();
        if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xlsm')) {
            return NextResponse.json(
                { message: 'Định dạng file không hỗ trợ. Chỉ chấp nhận .xlsx hoặc .xlsm' },
                { status: 400 }
            );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const result = await ExcelImportService.processWorkbook(buffer, dateFormat, dryRun);

        return NextResponse.json(result, { status: 200 });

    } catch (error) {
        console.error('❌ API Import Error:', error);

        const errorMessage = error instanceof Error ? error.message : 'Lỗi xử lý file Excel.';
        const status = errorMessage.includes('Thiếu sheet') ? 400 : 500;

        return NextResponse.json(
            {
                message: errorMessage,
                error: errorMessage,
                total_rows: 0,
                success_rows: 0,
                failed_rows: 0,
                errors: [{ sheet: 'Hệ thống', row: 0, message: errorMessage }]
            },
            { status }
        );
    }
}
