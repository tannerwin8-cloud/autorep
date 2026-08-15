import { adminDb } from '../lib/firebaseAdmin';

export type MachineFilter = {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
    project?: string;
    sort?: string;
    tab?: string;
};

export async function getMachines({
    page = 1,
    limit = 50,
    status,
    search,
    project,
    sort,
    tab
}: MachineFilter) {
    if (!adminDb) throw new Error('Firebase admin database not initialized');

    const snapshot = await adminDb.collection('machines').get();
    let data = snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));

    if (status && status !== 'all') {
        data = data.filter(m => m.status === status);
    }

    if (tab === 'overdue') {
        data = data.filter((m: any) => m.maintenance_status === 'QUÁ HẠN');
    } else if (tab === 'upcoming') {
        data = data.filter((m: any) => m.maintenance_status === 'SẮP ĐẾN HẠN');
    }

    if (project && project !== 'all') {
        data = data.filter(m => m.project_name === project);
    }

    if (search) {
        const sl = search.toLowerCase();
        data = data.filter(m => 
            (m.name?.toLowerCase().includes(sl)) || 
            (m.code?.toLowerCase().includes(sl))
        );
    }

    data.sort((a, b) => {
        if (sort === 'hours_desc') {
            return (b.current_hours || 0) - (a.current_hours || 0);
        } else if (sort === 'code_desc') {
            return String(b.code || '').localeCompare(String(a.code || ''));
        } else if (sort === 'code_asc') {
            return String(a.code || '').localeCompare(String(b.code || ''));
        } else {
            const timeA = new Date(a.created_at || 0).getTime();
            const timeB = new Date(b.created_at || 0).getTime();
            return timeB - timeA;
        }
    });

    const count = data.length;
    const from = (page - 1) * limit;
    const paginatedData = data.slice(from, from + limit);

    return {
        data: paginatedData,
        meta: {
            total: count,
            page,
            limit,
            totalPages: Math.ceil(count / limit)
        }
    };
}
