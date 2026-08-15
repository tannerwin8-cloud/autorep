import { createClient } from '@/utils/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

import maintenanceDataRaw from '@/data/maintenance_data.json'

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const machineCode = searchParams.get('machine_code')
    let model = searchParams.get('model')

    try {
        let jsonItems: any[] = []
        
        // 1. Find machine in JSON to get its model and JSON items
        if (machineCode) {
            const asset = (maintenanceDataRaw.assets as any[]).find(a => a.id.toLowerCase() === machineCode.toLowerCase())
            if (asset) {
                if (!model && asset.model) {
                    model = asset.model
                }
                if (asset.intervals) {
                    asset.intervals.forEach((interval: any) => {
                        const hours = parseInt(interval.hours)
                        interval.items.forEach((item: any) => {
                            jsonItems.push({
                                id: `json-${machineCode}-${hours}-${item.name}`,
                                machine_code: machineCode,
                                interval_hours: hours,
                                part_name: item.name,
                                part_code: item.idCode || '',
                                donaldson_code: item.donaldsonCode || '',
                                unit: item.unit || 'Cái',
                                quantity: parseInt(item.quantity) || 1,
                                vendor: item.vendor || '',
                                is_from_json: true
                            })
                        })
                    })
                }
            }
        }
        
        // 2. Query Supabase
        const supabase = await createClient()
        let query = supabase.from('maintenance_standards').select('*')
        
        if (machineCode && model) {
            query = query.or(`machine_code.eq.${machineCode},model_ref.eq.${model}`)
        } else if (machineCode) {
            query = query.eq('machine_code', machineCode)
        } else if (model) {
            query = query.eq('model_ref', model)
        }

        const { data: dbData, error } = await query
        if (error) throw error

        // Separate specific and generic DB items
        const specificDbItems: any[] = [];
        const genericDbItems: any[] = [];
        
        (dbData || []).forEach(item => {
            if (machineCode && item.machine_code && item.machine_code.toLowerCase() === machineCode.toLowerCase()) {
                specificDbItems.push(item);
            } else if (model && (!item.machine_code || item.machine_code.trim() === '') && item.model_ref === model) {
                genericDbItems.push(item);
            }
        });

        // 3. Merge matching the Web App logic (Specific DB > Generic DB > JSON)
        // Group everything by interval_hours
        const intervalsMap = new Map<number, { json: any[], generic: any[], specific: any[] }>();

        const getGroup = (hours: number) => {
            if (!intervalsMap.has(hours)) {
                intervalsMap.set(hours, { json: [], generic: [], specific: [] });
            }
            return intervalsMap.get(hours)!;
        };

        jsonItems.forEach(item => getGroup(item.interval_hours).json.push(item));
        genericDbItems.forEach(item => getGroup(item.interval_hours).generic.push(item));
        specificDbItems.forEach(item => getGroup(item.interval_hours).specific.push(item));

        const finalData: any[] = [];

        intervalsMap.forEach((group, hours) => {
            let mergedItems = [...group.json];

            const mergeList = (dbItems: any[]) => {
                dbItems.forEach(dbItem => {
                    const dbName = dbItem.part_name || dbItem.task_name || '';
                    const dbCode = dbItem.part_code || '';
                    
                    if (dbItem.note === 'HIDDEN') {
                        mergedItems = mergedItems.filter(ji => {
                            const jiName = ji.part_name || ji.task_name || '';
                            return jiName !== dbName;
                        });
                        return;
                    }

                    const existingIndex = mergedItems.findIndex(ji => {
                        const jiName = ji.part_name || ji.task_name || '';
                        const jiCode = ji.part_code || '';
                        return jiName === dbName || (jiCode && dbCode && jiCode === dbCode);
                    });

                    if (existingIndex === -1) {
                        mergedItems.push(dbItem);
                    } else {
                        mergedItems[existingIndex] = { ...mergedItems[existingIndex], ...dbItem };
                    }
                });
            };

            mergeList(group.generic);
            mergeList(group.specific);

            finalData.push(...mergedItems);
        });
        finalData.sort((a, b) => (a.interval_hours || 0) - (b.interval_hours || 0))

        return NextResponse.json({ data: finalData })
    } catch (e: any) {
        console.error('Error fetching standards:', e)
        return NextResponse.json({ error: e.message }, { status: 500 })
    }
}
