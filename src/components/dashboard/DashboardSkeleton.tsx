import React from "react"
import { Skeleton } from "@/components/ui/skeleton"

export function DashboardSkeleton() {
    return (
        <div className="space-y-6 pb-20 animate-in fade-in duration-500">
            {/* Header Skeleton */}
            <div className="relative overflow-hidden rounded-2xl bg-slate-200 h-48 p-6 shadow-sm">
                <div className="space-y-3">
                    <Skeleton className="h-8 w-48 bg-slate-300" />
                    <Skeleton className="h-4 w-32 bg-slate-300" />
                </div>
                <div className="mt-6 flex gap-3">
                    <Skeleton className="h-20 flex-1 rounded-xl bg-slate-300" />
                    <Skeleton className="h-20 flex-1 rounded-xl bg-slate-300" />
                </div>
            </div>

            {/* Status Cards Skeleton */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-24 rounded-2xl bg-slate-100" />
                ))}
            </div>

            {/* Monitoring Section Skeleton */}
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-4">
                <Skeleton className="h-5 w-40" />
                <div className="grid md:grid-cols-2 gap-6">
                    <Skeleton className="h-40 rounded-2xl" />
                    <Skeleton className="h-40 rounded-2xl" />
                </div>
            </div>

            {/* Quick Actions Skeleton */}
            <div className="space-y-3">
                <Skeleton className="h-6 w-32" />
                <div className="grid grid-cols-4 gap-4">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                        <div key={i} className="flex flex-col items-center gap-2">
                            <Skeleton className="h-12 w-12 rounded-xl" />
                            <Skeleton className="h-3 w-16" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
