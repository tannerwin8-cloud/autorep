import { NextRequest, NextResponse } from 'next/server';
import { ExcelImportService } from '@/lib/excel-import/service';
import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';

export async function GET(req: NextRequest) {
    const filePath = path.join(process.cwd(), 'exe/Mau_Nhat_Ky_Sua_Chua.xlsx');
    const tempPath = path.join(process.cwd(), 'scratch/temp_copied_import.xlsx');
    const outPath = path.join(process.cwd(), 'scratch/test_import_result.json');

    console.log('Testing ExcelImportService on:', filePath);

    try {
        const scratchDir = path.join(process.cwd(), 'scratch');
        if (!fs.existsSync(scratchDir)) {
            fs.mkdirSync(scratchDir, { recursive: true });
        }

        let buffer: Buffer;
        try {
            buffer = fs.readFileSync(filePath);
        } catch (directErr: any) {
            execSync(`powershell -Command "Copy-Item '${filePath}' '${tempPath}'"`);
            buffer = fs.readFileSync(tempPath);
        }

        const result = await ExcelImportService.processWorkbook(buffer, 'DDMMYYYY', true); // dryRun = true

        // Write to scratch file
        fs.writeFileSync(outPath, JSON.stringify(result, null, 2));

        // Clean up
        try {
            if (fs.existsSync(tempPath)) {
                fs.unlinkSync(tempPath);
            }
        } catch (e) {}

        return NextResponse.json({
            success: true,
            summary: {
                total_rows: result.total_rows,
                success_rows: result.success_rows,
                failed_rows: result.failed_rows,
                error_count: result.errors.length
            },
            details: result.details,
            errors_sample: result.errors.slice(0, 10),
            imported_data_sample: result.imported_data?.map(d => ({
                sheet: d.sheet,
                type: d.type,
                count: d.data.length,
                first_row: d.data[0] || null
            }))
        });

    } catch (e: any) {
        console.error('Test Import Error:', e);
        return NextResponse.json({ success: false, error: e.message });
    }
}
