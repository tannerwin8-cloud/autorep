'use client';

import React, { useState, useMemo, useDeferredValue, memo, useCallback } from 'react';
import { Search, HardDrive, Settings, Activity, Clock, ShieldCheck, Filter, ArrowUpDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

// --- TYPES & MOCK DATA ---

interface Device {
    id: string;
    name: string;
    code: string;
    status: 'active' | 'maintenance' | 'offline';
    department: string;
    lastService: string;
    usageHours: number;
    batteryLevel: number;
}

const DEPARTMENTS = ['Khái thác', 'Cơ điện', 'Vận tải', 'Xây dựng', 'Kỹ thuật'];
const STATUSES: Device['status'][] = ['active', 'maintenance', 'offline'];

// Rule 5.10: Lazy initialization for expensive data
const generateDevices = (count: number): Device[] => {
    return Array.from({ length: count }, (_, i) => ({
        id: `dev-${i}`,
        name: `Máy xúc Komatsu PC${200 + (i % 500)}`,
        code: `MX-${(1000 + i).toString().padStart(5, '0')}`,
        status: STATUSES[i % 3],
        department: DEPARTMENTS[i % DEPARTMENTS.length],
        lastService: new Date(Date.now() - (i % 30) * 24 * 60 * 60 * 1000).toLocaleDateString('vi-VN'),
        usageHours: 1000 + (i * 7) % 5000,
        batteryLevel: Math.floor(Math.random() * 100),
    }));
};

// --- SUB-COMPONENTS ---

// Rule 5.5: Extract to memoized components
// Rule 6.2: Using content-visibility: auto for performance
const DeviceCard = memo(({ device }: { device: Device }) => {
    const statusColors = {
        active: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
        maintenance: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
        offline: 'bg-rose-500/10 text-rose-500 border-rose-500/20',
    };

    return (
        <Card
            className="group overflow-hidden border-slate-800 bg-slate-900/50 backdrop-blur-sm transition-all hover:border-blue-500/50 hover:shadow-[0_0_20px_rgba(59,130,246,0.15)]"
            style={{
                contentVisibility: 'auto',
                containIntrinsicSize: '0 160px'
            } as React.CSSProperties}
        >
            <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${statusColors[device.status]}`}>
                            <HardDrive className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-100 group-hover:text-blue-400 transition-colors">
                                {device.name}
                            </h3>
                            <p className="text-xs text-slate-500 font-mono tracking-wider">{device.code}</p>
                        </div>
                    </div>
                    <Badge variant="outline" className={`${statusColors[device.status]} border-none font-medium`}>
                        {device.status.toUpperCase()}
                    </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-slate-400">
                            <Settings className="w-3.5 h-3.5" />
                            <span>{device.department}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400">
                            <Activity className="w-3.5 h-3.5" />
                            <span>{device.usageHours}h hoạt động</span>
                        </div>
                    </div>
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-slate-400 text-right justify-end">
                            <span>{device.lastService}</span>
                            <Clock className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400 text-right justify-end">
                            <span className={device.batteryLevel < 20 ? 'text-rose-400' : ''}>
                                Pin: {device.batteryLevel}%
                            </span>
                            <ShieldCheck className="w-3.5 h-3.5" />
                        </div>
                    </div>
                </div>

                {/* Progress bar visual */}
                <div className="mt-4 h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                        className={`h-full transition-all duration-1000 ${device.status === 'active' ? 'bg-emerald-500' :
                                device.status === 'maintenance' ? 'bg-amber-500' : 'bg-rose-500'
                            }`}
                        style={{ width: `${(device.usageHours % 100)}%` }}
                    />
                </div>
            </CardContent>
        </Card>
    );
});

DeviceCard.displayName = 'DeviceCard';

// --- MAIN COMPONENT ---

export default function EfficientDeviceList() {
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<'all' | Device['status']>('all');

    // Rule 5.11: Use useDeferredValue for non-urgent updates (filtering 10k items)
    const deferredSearch = useDeferredValue(search);

    // Rule 5.10 & 7.4: Cache the generated data
    const allDevices = useMemo(() => generateDevices(10000), []);

    // Rule 101/7.2: Filtering logic optimized with memo
    const filteredDevices = useMemo(() => {
        let results = allDevices;

        if (filter !== 'all') {
            results = results.filter(d => d.status === filter);
        }

        if (deferredSearch) {
            const q = deferredSearch.toLowerCase();
            results = results.filter(d =>
                d.name.toLowerCase().includes(q) ||
                d.code.toLowerCase().includes(q) ||
                d.department.toLowerCase().includes(q)
            );
        }

        return results;
    }, [allDevices, deferredSearch, filter]);

    // Rule 5.6: Narrow effect dependencies/callbacks
    const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(e.target.value);
    }, []);

    return (
        <div className="min-h-screen bg-[#020617] text-slate-200 p-6 space-y-8 font-sans">
            {/* Header Section */}
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-800/60 sticky top-0 bg-[#020617]/80 backdrop-blur-xl z-20">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
                        Hệ thống Quản lý Thiết bị
                    </h1>
                    <p className="text-slate-400 mt-1">
                        Đang hiển thị <span className="text-blue-400 font-medium">{filteredDevices.length.toLocaleString()}</span> / 10.000 máy móc
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-blue-400 transition-colors" />
                        <Input
                            placeholder="Tìm kiếm tên, mã, bộ phận..."
                            className="pl-10 w-full md:w-[300px] bg-slate-900/50 border-slate-800 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                            value={search}
                            onChange={handleSearchChange}
                        />
                    </div>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" className="border-slate-800 bg-slate-900/50 text-slate-300">
                                <Filter className="w-4 h-4 mr-2" />
                                Trạng thái: {filter.toUpperCase()}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="bg-slate-900 border-slate-800 text-slate-300">
                            <DropdownMenuItem onClick={() => setFilter('all')}>Tất cả</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setFilter('active')}>Đang hoạt động</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setFilter('maintenance')}>Bảo trì</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setFilter('offline')}>Ngoại tuyến</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <Button variant="outline" className="border-slate-800 bg-slate-900/50 text-slate-300">
                        <ArrowUpDown className="w-4 h-4 mr-2" />
                        Sắp xếp
                    </Button>
                </div>
            </header>

            {/* Stats Quick View */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                    { label: 'Tổng thiết bị', value: '10,000', color: 'text-blue-400' },
                    { label: 'Sẵn sàng', value: '3,334', color: 'text-emerald-400' },
                    { label: 'Đang bảo trì', value: '3,333', color: 'text-amber-400' },
                    { label: 'Ngừng hoạt động', value: '3,333', color: 'text-rose-400' },
                ].map((stat, i) => (
                    <div key={i} className="bg-slate-900/40 border border-slate-800/60 p-4 rounded-xl backdrop-blur-sm">
                        <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">{stat.label}</p>
                        <p className={`text-2xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
                    </div>
                ))}
            </div>

            {/* Main List */}
            <main className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-20">
                {filteredDevices.map((device) => (
                    <DeviceCard key={device.id} device={device} />
                ))}

                {filteredDevices.length === 0 && (
                    <div className="col-span-full py-20 text-center space-y-4">
                        <div className="bg-slate-900/50 w-20 h-20 rounded-full flex items-center justify-center mx-auto border border-slate-800">
                            <Search className="w-8 h-8 text-slate-600" />
                        </div>
                        <div>
                            <p className="text-xl font-medium text-slate-400">Không tìm thấy thiết bị nào</p>
                            <p className="text-slate-500 text-sm">Thử với từ khoá khác hoặc thay đổi bộ lọc</p>
                        </div>
                        <Button variant="link" className="text-blue-400" onClick={() => setSearch('')}>
                            Xoá tìm kiếm
                        </Button>
                    </div>
                )}
            </main>

            {/* Floating Status Bar (Pure Aesthetic) */}
            <footer className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/80 backdrop-blur-2xl border border-white/5 py-3 px-6 rounded-full shadow-2xl z-30 hidden md:flex items-center gap-8">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-medium text-slate-300">SERVER STATUS: OPTIMAL</span>
                </div>
                <div className="h-4 w-[1px] bg-slate-800" />
                <div className="text-xs font-medium text-slate-400">
                    Uptime: <span className="text-slate-200">99.98%</span>
                </div>
                <div className="h-4 w-[1px] bg-slate-800" />
                <div className="text-xs font-medium text-slate-400 uppercase tracking-tight">
                    System Load: <span className="text-slate-200">0.02ms</span>
                </div>
            </footer>
        </div>
    );
}
