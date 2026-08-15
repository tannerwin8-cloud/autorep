import { NextRequest, NextResponse } from 'next/server';
import { OdoImportService } from '@/lib/odo-import/service';

/**
 * API: POST /api/import/odo
 * Description: Import Excel file to update machine ODO usage and maintenance status.
 */
export async function POST(req: NextRequest) {
    try {
        const formData = (await req.formData()) as any;
        const file = formData.get('file') as File;

        if (!file) {
            return NextResponse.json({ error: "Vui lòng chọn file Excel." }, { status: 400 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const result = await OdoImportService.processExcel(buffer, file.name);

        return NextResponse.json(result, { status: 200 });
    } catch (error: any) {
        console.error("Import API Error:", error);
        return NextResponse.json({
            error: "Đã có lỗi xảy ra trong quá trình xử lý file.",
            details: error.message
        }, { status: 500 });
    }
}
