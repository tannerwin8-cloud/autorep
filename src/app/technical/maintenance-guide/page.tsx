"use client"

import { Suspense, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Wrench, ChevronLeft, Search, Plus, RefreshCw, Upload, Database, CircleAlert } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { UniversalImport } from "@/components/settings/UniversalImport"
import { QRSearch } from "./components/QRSearch"
import { MaintenanceActionHeader } from "./components/MaintenanceActionHeader"
import { MaintenanceList } from "./components/MaintenanceList"
import { EditItemModal } from "./components/EditItemModal"
import { BulkEditModal } from "./components/BulkEditModal"
import { useMaintenanceGuide } from "./hooks/useMaintenanceGuide"
import { format } from 'date-fns'
import { cn } from "@/lib/utils"

function MaintenanceGuideContent() {
    const router = useRouter()
    const {
        data,
        searchTerm, setSearchTerm,
        selectedId, setSelectedId,
        activeIntervals, setActiveIntervals,
        isExporting,
        editingItem, setEditingItem,
        selectedItems, setSelectedItems,
        isCreatingTicket,
        collapsedIntervals,
        isBulkEditing, setIsBulkEditing,
        bulkCode, setBulkCode,
        localHiddenKeys,
        selectedObject,
        isValidating,
        contentRef,
        
        // Handlers
        handleSelect,
        toggleInterval,
        toggleCollapse,
        toggleSelectItem,
        handleSaveEdit,
        handleDeleteItem,
        handleCreateBM01,
        handleExport,
        handleExportExcel,
        handleBulkSave,
        mutate
    } = useMaintenanceGuide()

    // Additional derived state for the UI
    const matchedGlobalItems = useMemo(() => {
        const matches: any[] = []
        // Removed global search logic as it's no longer used here
        return matches
    }, [data])

    // Loading skeleton
    if (selectedObject && selectedObject.intervals.length === 0 && isValidating) {
        return (
            <div className="min-h-screen bg-white -m-4 md:-m-6">
                <div className="bg-white sticky top-0 z-10 px-4 py-3 flex items-center justify-between shadow-sm border-b border-slate-100">
                    <button onClick={() => setSelectedId(null)} className="flex items-center text-[#3B5998] font-medium text-lg">
                        <ChevronLeft className="w-6 h-6 mr-1" /> Quay lại
                    </button>
                    <div className="font-bold text-slate-900 text-lg">{selectedObject.id}</div>
                    <div className="w-20" />
                </div>
                <div className="p-6 space-y-4 animate-pulse">
                    <div className="h-10 bg-slate-100 rounded-2xl w-3/4" />
                    <div className="h-8 bg-slate-100 rounded-xl w-1/2" />
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-16 bg-slate-50 rounded-2xl border border-slate-100" />
                    ))}
                </div>
                <p className="text-center text-slate-400 text-sm">Đang tải dữ liệu bảo dưỡng...</p>
            </div>
        )
    }

    if (!selectedObject) {
        return (
            <div className="max-w-5xl mx-auto py-12 px-4">
                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-blue-100 transition-transform hover:scale-105">
                        <Wrench className="w-8 h-8" />
                    </div>
                    <div className="flex items-center justify-center gap-3 mb-2">
                        <h1 className="text-xl md:text-3xl font-extrabold text-slate-900 tracking-tight">Hướng dẫn Bảo dưỡng</h1>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="border-slate-200 text-slate-700 bg-white hover:bg-slate-50 shadow-sm rounded-xl h-9 w-9"
                                    title="Import Dữ liệu"
                                >
                                    <Upload className="h-4 w-4 text-blue-600" />
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-4xl bg-white/80 backdrop-blur-xl border-none p-0 shadow-2xl overflow-y-auto max-h-[90vh]">
                                <DialogHeader className="sr-only">
                                    <DialogTitle>Import Dữ liệu Định mức Bảo dưỡng</DialogTitle>
                                </DialogHeader>
                                <UniversalImport />
                            </DialogContent>
                        </Dialog>
                        <Button
                            variant="outline"
                            size="icon"
                            className="border-slate-200 text-slate-700 bg-white hover:bg-slate-50 shadow-sm rounded-xl h-9 w-9"
                            onClick={() => router.push('/technical/maintenance-guide/bulk-update')}
                            title="Cập nhật Mã hàng loạt"
                        >
                            <Database className="h-4 w-4 text-orange-600" />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon"
                            className="border-slate-200 text-emerald-700 bg-white hover:bg-slate-50 shadow-sm rounded-xl h-9 w-9"
                            onClick={() => {
                                const newId = prompt("Nhập mã máy hoặc model mới:")
                                if (newId) handleSelect({ id: newId.trim().toUpperCase() })
                            }}
                            title="Thêm mới danh mục"
                        >
                            <Plus className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon"
                            className="border-slate-200 text-slate-700 bg-white hover:bg-slate-50 shadow-sm rounded-xl h-9 w-9"
                            onClick={() => window.location.reload()}
                            title="Làm mới dữ liệu"
                        >
                            <RefreshCw className="h-4 w-4 text-slate-500" />
                        </Button>
                    </div>
                    <p className="text-slate-500 text-sm md:text-lg">Tra cứu danh mục vật tư bảo dưỡng chuẩn</p>
                </div>

                <QRSearch searchTerm={searchTerm} setSearchTerm={setSearchTerm} data={data} handleSelect={handleSelect} />

                <div className="mt-12 grid grid-cols-1 gap-4">
                    {searchTerm.length >= 2 && !((data.assets || []).some((a: any) => a.id.toLowerCase().includes(searchTerm.toLowerCase())) ||
                        (data.models || []).some((m: any) => m.id.toLowerCase().includes(searchTerm.toLowerCase()))) && (
                        <div className="p-8 bg-blue-50/50 rounded-2xl border border-dashed border-blue-200 text-center flex flex-col items-center gap-4 animate-in fade-in">
                            <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-blue-100 flex items-center justify-center text-blue-500 mb-2">
                                <Search className="w-8 h-8" />
                            </div>
                            <p className="text-slate-600 font-medium">Chưa có dữ liệu định mức cho máy/model "<span className="font-bold text-slate-900">{searchTerm}</span>".</p>
                            <Button
                                onClick={() => handleSelect({ id: searchTerm.trim().toUpperCase(), intervals: [] })}
                                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-500/20 h-11 px-6"
                            >
                                <Plus className="w-5 h-5 mr-2" />
                                Tạo danh mục bảo dưỡng cho {searchTerm.trim().toUpperCase()}
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-white -m-4 md:-m-6 pb-20">
            <MaintenanceActionHeader 
                selectedObject={selectedObject} 
                setSelectedId={setSelectedId} 
                isExporting={isExporting} 
                handleDownloadImage={() => handleExport('image')} 
                handleCopyImage={() => handleExport('copy')} 
                handleExportExcel={handleExportExcel}
            />

            <div ref={contentRef} className="bg-white overflow-hidden shadow-sm border-t border-slate-100">
                {isExporting && (
                    <div className="px-6 py-6 border-b-4 border-[#123788] bg-slate-50">
                        <div className="flex justify-between items-start">
                            <div>
                                <h1 className="text-2xl font-black text-slate-900 uppercase">Danh mục vật tư bảo dưỡng</h1>
                                <p className="text-blue-600 font-bold text-sm tracking-widest mt-1">VINCONS EQUIPMENT MANAGEMENT SYSTEM</p>
                            </div>
                            <div className="bg-[#123788] text-white px-4 py-2 rounded-xl font-black text-xl shadow-lg">
                                {selectedObject.id}
                            </div>
                        </div>
                    </div>
                )}

                <div className={cn("px-4 py-4 overflow-x-auto whitespace-nowrap scrollbar-hide bg-white border-b border-slate-50", isExporting && "hidden")}>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setActiveIntervals(activeIntervals.length === selectedObject.intervals.length ? [selectedObject.intervals[0].hours] : selectedObject.intervals.map((i: any) => i.hours))}
                            className={cn("px-5 py-2.5 rounded-full text-sm font-bold transition-all", activeIntervals.length === selectedObject.intervals.length ? 'bg-[#123788] text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}
                        >
                            Tất cả
                        </button>
                        {selectedObject.intervals.map((int: any) => (
                            <button
                                key={int.hours}
                                onClick={() => toggleInterval(int.hours)}
                                className={cn("px-5 py-2.5 rounded-full text-sm font-bold transition-all", activeIntervals.includes(int.hours) ? 'bg-[#E7F3FF] text-[#1877F2] shadow-sm ring-1 ring-[#1877F2]/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}
                            >
                                Mức {int.hours}
                            </button>
                        ))}
                        <button
                            onClick={() => setEditingItem({ interval: '', index: null, data: { name: '', unit: 'Cái', quantity: 1 } })}
                            className="px-5 py-2.5 rounded-full text-sm font-bold transition-all border-2 border-dashed border-slate-300 text-slate-500 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50 flex items-center justify-center gap-1.5"
                        >
                            <Plus className="w-4 h-4 stroke-[3px]" />
                             Thêm mức
                        </button>
                    </div>
                </div>

                <MaintenanceList selectedObject={selectedObject} activeIntervals={activeIntervals} collapsedIntervals={collapsedIntervals} toggleCollapse={toggleCollapse} isExporting={isExporting} selectedItems={selectedItems} toggleSelectItem={toggleSelectItem} setEditingItem={setEditingItem} handleDeleteItem={handleDeleteItem} handleQuickBulkEdit={(item: any) => {
                    const itemsToUpdate: any[] = []
                    selectedObject.intervals.forEach((interval: any) => {
                        const match = interval.items.find((i: any) => i.name === item.name)
                        if (match) itemsToUpdate.push({ ...match, intervalHours: interval.hours })
                    })
                    setSelectedItems(itemsToUpdate)
                    setBulkCode({ idCode: item.idCode || '', donaldsonCode: item.donaldsonCode || '', name: item.name || '', unit: item.unit || 'Cái', quantity: item.quantity?.toString() || '1' })
                    setIsBulkEditing(true)
                }} localHiddenKeys={localHiddenKeys} selectedId={selectedId} />

                {activeIntervals.length === 1 && !isExporting && (
                    <div className="p-4 bg-slate-50 border-t border-slate-100">
                        <Button
                            variant="outline"
                            className="w-full h-11 border-dashed border-slate-300 text-slate-600 hover:text-blue-600 hover:bg-white transition-all font-bold rounded-xl shadow-sm"
                            onClick={() => setEditingItem({ interval: activeIntervals[0], index: null, data: { name: '', unit: 'Cái', quantity: 1 } })}
                        >
                            <Plus className="w-5 h-5 mr-2" /> Thêm vật tư mới
                        </Button>
                    </div>
                )}

                <EditItemModal editingItem={editingItem} setEditingItem={setEditingItem} handleSaveEdit={handleSaveEdit} />
                
                <BulkEditModal isBulkEditing={isBulkEditing} setIsBulkEditing={setIsBulkEditing} selectedItems={selectedItems} bulkCode={bulkCode} setBulkCode={setBulkCode} handleBulkSave={handleBulkSave} />

                {selectedItems.length > 0 && !isExporting && (
                    <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-10 duration-500 max-w-[95vw]">
                        <div className="bg-slate-900 border border-slate-800 text-white rounded-[28px] py-4 px-8 shadow-2xl flex items-center gap-8 backdrop-blur-xl bg-slate-900/90 ring-1 ring-white/10">
                            <div className="flex items-center gap-4 pr-8 border-r border-slate-700">
                                <div className="w-10 h-10 rounded-2xl bg-emerald-500 flex items-center justify-center font-black text-sm ring-4 ring-emerald-500/20 shadow-lg shadow-emerald-500/10">
                                    {selectedItems.length}
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-xs font-black uppercase tracking-widest text-slate-400 leading-none">Vật tư</span>
                                    <span className="text-sm font-bold tracking-tight text-white mt-1">Sẵn sàng xuất phiếu</span>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <Button
                                    onClick={handleCreateBM01}
                                    disabled={isCreatingTicket}
                                    className="bg-white text-slate-900 hover:bg-slate-100 rounded-2xl font-black text-xs h-12 px-8 gap-3 shadow-xl transition-all"
                                >
                                    {isCreatingTicket ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-5 h-5 text-emerald-600" />}
                                    LẬP PHIẾU BM01
                                </Button>
                                <Button
                                    variant="ghost"
                                    onClick={() => setSelectedItems([])}
                                    className="text-slate-400 hover:text-white rounded-xl font-bold text-xs h-10 px-4"
                                >
                                    HỦY
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default function MaintenanceGuidePage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
            <MaintenanceGuideContent />
        </Suspense>
    )
}
