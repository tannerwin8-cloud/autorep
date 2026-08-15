import { NextRequest, NextResponse } from 'next/server';
import { ExcelImportService } from '@/lib/excel-import/service';
import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';

export async function GET(req: NextRequest) {
    const filePath = path.join(process.cwd(), 'exe/Mau_Nhat_Ky_Sua_Chua.xlsx');
    const tempPath = path.join(process.cwd(), 'scratch/temp_copied_real.xlsx');
    const outPath = path.join(process.cwd(), 'scratch/real_import_result.json');

    console.log('--- STARTING REAL IMPORT DIAGNOSTIC ---');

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

        console.log('File size:', buffer.length, 'bytes');

        // Let's execute the real import (dryRun = false)
        const t0 = performance.now();
        const result = await ExcelImportService.processWorkbook(buffer, 'DDMMYYYY', false);
        const duration = Math.round(performance.now() - t0);

        console.log(`--- REAL IMPORT FINISHED IN ${duration}ms ---`);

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
            duration_ms: duration,
            summary: {
                total_rows: result.total_rows,
                success_rows: result.success_rows,
                failed_rows: result.failed_rows,
                error_count: result.errors.length
            },
            details: result.details,
            errors_sample: result.errors.slice(0, 50)
        });

    } catch (e: any) {
        console.error('CRITICAL REAL IMPORT FAILURE:', e);
        
        const errLogPath = path.join(process.cwd(), 'scratch/real_import_critical_error.json');
        fs.writeFileSync(errLogPath, JSON.stringify({
            message: e.message,
            stack: e.stack
        }, null, 2));

        return NextResponse.json({ 
            success: false, 
            error: e.message,
            stack: e.stack 
        });
    }
}
