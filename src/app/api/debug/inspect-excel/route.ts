import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';

export async function GET(req: NextRequest) {
    const filePath = path.join(process.cwd(), 'exe/Mau_Nhat_Ky_Sua_Chua.xlsx');
    const tempPath = path.join(process.cwd(), 'scratch/temp_copied.xlsx');
    const outPath = path.join(process.cwd(), 'scratch/excel_data.json');
    
    console.log('Inspecting file via Next.js API:', filePath);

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

        const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
        const sheetNames = workbook.SheetNames;
        
        const details = sheetNames.map(sheetName => {
            const sheet = workbook.Sheets[sheetName];
            const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1:A1');
            
            const rows = [];
            for (let r = range.s.r; r <= Math.min(range.e.r, 20); r++) {
                const row = [];
                for (let c = range.s.c; c <= range.e.c; c++) {
                    const cellAddress = XLSX.utils.encode_cell({ r, c });
                    const cell = sheet[cellAddress];
                    row.push(cell ? cell.v : null);
                }
                rows.push(row);
            }
            return {
                sheetName,
                ref: sheet['!ref'],
                rows: rows.map(r => r.slice(0, 20))
            };
        });

        const responseObj = {
            success: true,
            filePath,
            sheetNames,
            details
        };

        // Write to scratch JSON file
        fs.writeFileSync(outPath, JSON.stringify(responseObj, null, 2));

        // Clean up temp file
        try {
            if (fs.existsSync(tempPath)) {
                fs.unlinkSync(tempPath);
            }
        } catch (cleanupErr) {}

        return NextResponse.json(responseObj);

    } catch (e: any) {
        console.error('API Error:', e);
        return NextResponse.json({ success: false, error: e.message });
    }
}
