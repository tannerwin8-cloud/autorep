import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import * as XLSX from 'xlsx';
import path from 'path';
import fs from 'fs';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const report: any = {
            excel: {},
            database: {}
        };

        // 1. Read Excel file if it exists
        const excelPath = path.join(process.cwd(), 'maintenance_update.xlsx');
        if (fs.existsSync(excelPath)) {
            report.excel.status = 'FOUND';
            report.excel.path = excelPath;
            report.excel.size_bytes = fs.statSync(excelPath).size;

            const workbook = XLSX.readFile(excelPath);
            report.excel.sheets = workbook.SheetNames;

            const sheetName = workbook.SheetNames.find(name => 
                name.includes("Chi tiết bảo dưỡng") || 
                name.includes("Bảo dưỡng") || 
                name.includes("Maintenance")
            );

            if (sheetName) {
                report.excel.maintenance_sheet_found = sheetName;
                const sheet = workbook.Sheets[sheetName];
                const rawRecords: any[] = XLSX.utils.sheet_to_json(sheet);
                report.excel.total_parsed_rows = rawRecords.length;

                // Extract all unique machine codes from Excel
                const excelMachines: any = {};
                rawRecords.forEach(r => {
                    const candidates = [
                        "mã ts", "mã tài sản", "mã quản lý", "mã thiết bị", "mã tb", "mã máy", "mã xe", "mã", "machine_code", "code"
                    ];
                    let code = "";
                    for (const candidate of candidates) {
                        const val = r[candidate];
                        if (val !== undefined && val !== null && String(val).trim() !== "") {
                            code = String(val).trim().toUpperCase();
                            break;
                        }
                    }
                    if (code) {
                        excelMachines[code] = (excelMachines[code] || 0) + 1;
                    }
                });

                report.excel.unique_machines_count = Object.keys(excelMachines).length;
                report.excel.machines_sample_count = Object.entries(excelMachines)
                    .map(([code, count]) => ({ code, excel_row_count: count }))
                    .sort((a, b) => b.excel_row_count - a.excel_row_count);
            } else {
                report.excel.maintenance_sheet_found = null;
            }
        } else {
            report.excel.status = 'NOT_FOUND';
        }

        // 2. Query Database - Total machines and maintenance logs
        const { count: totalMachines, error: mErr } = await supabaseServer
            .from('machines')
            .select('*', { count: 'exact', head: true });
        
        if (mErr) {
            report.database.machines_error = mErr.message;
        } else {
            report.database.total_machines_in_db = totalMachines;
        }

        const { count: totalLogs, error: lErr } = await supabaseServer
            .from('maintenance_history')
            .select('*', { count: 'exact', head: true });

        if (lErr) {
            report.database.logs_error = lErr.message;
        } else {
            report.database.total_logs_in_db = totalLogs;
        }

        // 3. Query all maintenance logs with machine counts
        const { data: dbLogs, error: fetchErr } = await supabaseServer
            .from('maintenance_history')
            .select('machine_code, hours_at_maintenance, date, maintenance_level');

        if (fetchErr) {
            report.database.logs_fetch_error = fetchErr.message;
        } else if (dbLogs) {
            const dbMachineCounts: any = {};
            dbLogs.forEach((log: any) => {
                const code = log.machine_code || 'UNKNOWN';
                dbMachineCounts[code] = (dbMachineCounts[code] || 0) + 1;
            });

            report.database.machines_with_logs_in_db_count = Object.keys(dbMachineCounts).length;
            report.database.machines_with_logs = Object.entries(dbMachineCounts)
                .map(([code, count]) => ({ code, db_log_count: count }))
                .sort((a, b) => b.db_log_count - a.db_log_count);

            // Log details for samples like BL0301, BL0046, BL0325, BL0334
            const testCodes = ['BL0301', 'BL0046', 'BL0325', 'BL0334'];
            report.database.sample_logs = {};
            testCodes.forEach(code => {
                const logsForCode = dbLogs.filter((log: any) => log.machine_code === code);
                report.database.sample_logs[code] = {
                    count: logsForCode.length,
                    logs: logsForCode.slice(0, 5)
                };
            });
        }

        return NextResponse.json(report);
    } catch (err: any) {
        return NextResponse.json({ error: err.message, stack: err.stack });
    }
}
