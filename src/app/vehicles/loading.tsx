import { Skeleton } from "@/components/ui/skeleton"

export default function VehiclesLoading() {
    return (
        <div className="space-y-6 container mx-auto p-4 md:p-8 animate-in fade-in duration-500">
            {/* Header Skeleton */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-2">
                <div className="space-y-3">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-10 w-64" />
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <Skeleton className="h-11 w-full md:w-32 rounded-xl" />
                    <Skeleton className="h-11 w-full md:w-32 rounded-xl" />
                </div>
            </div>

            {/* Stats Skeleton */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[...Array(4)].map((_, i) => (
                    <Skeleton key={i} className="h-24 rounded-2xl border" />
                ))}
            </div>

            {/* Toolbar Skeleton */}
            <div className="space-y-4">
                <Skeleton className="h-16 w-full rounded-2xl" />
                <div className="flex flex-col md:flex-row gap-4">
                    <Skeleton className="h-10 flex-1 rounded-xl" />
                    <Skeleton className="h-10 w-full md:w-48 rounded-xl" />
                    <Skeleton className="h-10 w-full md:w-48 rounded-xl" />
                </div>
            </div>

            {/* Grid Skeleton */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {[...Array(8)].map((_, i) => (
                    <Skeleton key={i} className="h-48 w-full rounded-2xl border" />
                ))}
            </div>
        </div>
    )
}
