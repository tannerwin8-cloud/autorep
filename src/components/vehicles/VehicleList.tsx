import { VehicleCard } from "./VehicleCard"
import { VehiclePagination } from "./VehiclePagination"
import { getMachines } from "@/services/machineService"
interface VehicleListProps {
    searchParams: { [key: string]: string | string[] | undefined }
}

export async function VehicleList({ searchParams }: VehicleListProps) {
    const project = searchParams?.project as string
    const search = searchParams?.search as string
    const tab = searchParams?.tab as string // 'overdue', 'upcoming'
    const sort = searchParams?.sort as string // 'code_asc', 'code_desc', 'hours_desc'
    const page = Number(searchParams?.page) || 1
    const pageSize = 24

    // ADVANCED FILTERING STRATEGY
    // We now rely entirely on the rebuilt `getMachines` service powered by Firebase,
    // which natively supports `tab` filtering via the `maintenance_status` parameter.

    const { data: machines, meta } = await getMachines({
        page,
        limit: pageSize,
        project,
        search,
        sort,
        tab,
        status: 'active'
    });

    const totalCount = meta.total;
    const totalPages = meta.totalPages;

    if (!machines || machines.length === 0) {
        return <div className="text-gray-500 p-8 text-center bg-white rounded-xl border border-dashed">Không tìm thấy thiết bị nào.</div>
    }

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {machines.map((machine: any) => (
                    <VehicleCard key={machine.id} machine={machine} />
                ))}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
                <VehiclePagination totalPages={totalPages} currentPage={page} />
            )}

            <div className="text-center text-xs text-gray-400 mt-4">
                Hiển thị {machines.length} / {totalCount} kết quả
            </div>
        </div>
    )
}
