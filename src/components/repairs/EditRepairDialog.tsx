"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Loader2, Save } from "lucide-react"
import { RepairInfoTab } from "./RepairInfoTab"
import { RepairMaterialsTab } from "./RepairMaterialsTab"
import { RepairAcceptanceTab } from "./RepairAcceptanceTab"
import { useEditRepairForm } from "@/hooks/useEditRepairForm"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { useProjectContext } from "@/contexts/ProjectContext"

interface EditRepairDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    repair: any
    onSuccess?: (updatedRepair: any) => void
    machines?: any[]
}

export function EditRepairDialog({ open, onOpenChange, repair, onSuccess, machines = [] }: EditRepairDialogProps) {
    const { activeProjectIds } = useProjectContext()
    const {
        loading,
        materials,
        warehouseMaterials,
        ticketCode,
        setTicketCode,
        serviceType,
        setServiceType,
        activeTab,
        setActiveTab,
        status,
        setStatus,
        acceptanceMsg,
        setAcceptanceMsg,
        newItem,
        setNewItem,
        editInfo,
        setEditInfo,
        newOdoImage,
        setNewOdoImage,
        odoImagePreview,
        editingIndex,
        handleMaterialInput,
        handleQuantityChange,
        handleAddItem,
        handleEditItem,
        handleCancelEdit,
        handleRemoveItem,
        handleSave,
        onAddBulkMaterials,
        hasDraft,
        restoreDraft,
        discardDraft,
        dbSigners,
        entity,
        setEntity,
        currentProjectId
    } = useEditRepairForm({ repair, open, onOpenChange, onSuccess });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[1000px] w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] overflow-hidden flex flex-col p-0 sm:p-6 sm:rounded-3xl border-none">
                <DialogHeader className="p-4 sm:p-0 border-b sm:border-none">
                    <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">Cập nhật phiếu sửa chữa</DialogTitle>
                </DialogHeader>

                {hasDraft && (
                    <div className="bg-amber-50 border-b border-amber-100 p-2 px-4 flex items-center justify-between animate-in slide-in-from-top-2">
                        <div className="flex items-center gap-2 text-xs font-medium text-amber-800">
                            <span>⚠️ Có bản nháp chưa lưu từ lần trước.</span>
                        </div>
                        <div className="flex gap-2">
                            <Button size="sm" variant="ghost" onClick={discardDraft} className="text-amber-700 hover:bg-amber-100 h-7 text-[10px] font-bold">Hủy bỏ</Button>
                            <Button size="sm" onClick={restoreDraft} className="bg-amber-500 hover:bg-amber-600 text-white h-7 text-[10px] font-bold shadow-sm">Khôi phục</Button>
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-0 sm:py-0">
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full flex-1 flex flex-col min-h-0">
                        <TabsList className="grid w-full grid-cols-3 bg-slate-100/50 p-1 rounded-xl mb-4">
                            <TabsTrigger
                                value="info"
                                className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] sm:text-xs font-bold uppercase transition-all"
                            >
                                Yêu cầu
                            </TabsTrigger>
                            <TabsTrigger
                                value="materials"
                                className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] sm:text-xs font-bold uppercase transition-all"
                            >
                                Vật tư
                            </TabsTrigger>
                            <TabsTrigger
                                value="acceptance"
                                className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] sm:text-xs font-bold uppercase transition-all"
                            >
                                Nghiệm thu
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="info" className="space-y-4 focus-visible:outline-none focus:outline-none outline-none">
                            <RepairInfoTab
                                editInfo={editInfo}
                                setEditInfo={setEditInfo}
                                serviceType={serviceType}
                                setServiceType={setServiceType}
                                status={status}
                                setStatus={setStatus}
                                odoImagePreview={odoImagePreview}
                                setNewOdoImage={setNewOdoImage}
                                entity={entity}
                                setEntity={setEntity}
                            />
                        </TabsContent>

                        <TabsContent value="materials" className="space-y-4 focus:outline-none outline-none">
                            <RepairMaterialsTab
                                ticketCode={ticketCode}
                                setTicketCode={setTicketCode}
                                materials={materials}
                                warehouseMaterials={warehouseMaterials}
                                newItem={newItem}
                                setNewItem={setNewItem}
                                editingIndex={editingIndex}
                                handleMaterialInput={handleMaterialInput}
                                handleQuantityChange={handleQuantityChange}
                                handleAddItem={handleAddItem}
                                handleEditItem={handleEditItem}
                                handleRemoveItem={handleRemoveItem}
                                handleCancelEdit={handleCancelEdit}
                                machineCode={editInfo.machineCode}
                                currentProjectId={currentProjectId}
                                activeProjectIds={activeProjectIds}
                                projectName={repair?.machines?.project_name || repair?.project_name || ""}
                                serviceType={serviceType}
                                onAddBulkMaterials={onAddBulkMaterials}
                            />
                        </TabsContent>

                        <TabsContent value="acceptance" className="space-y-4 focus:outline-none outline-none">
                            <RepairAcceptanceTab
                                acceptanceMsg={acceptanceMsg}
                                setAcceptanceMsg={setAcceptanceMsg}
                                dbSigners={dbSigners}
                                entity={entity}
                            />
                        </TabsContent>
                    </Tabs>
                </div>

                <div className="flex flex-col gap-3 p-4 sm:p-0 border-t sm:border-none bg-white sm:bg-transparent mt-auto">
                    <div className="flex sm:hidden gap-2">
                        <Button
                            variant="outline"
                            disabled={activeTab === 'info'}
                            onClick={() => setActiveTab(activeTab === 'materials' ? 'info' : 'materials')}
                            className="flex-1 rounded-xl h-11 text-[11px] font-black border-slate-200 text-slate-500 disabled:opacity-30"
                        >
                            &larr; QUAY LẠI
                        </Button>
                        <Button
                            disabled={activeTab === 'acceptance'}
                            onClick={() => setActiveTab(activeTab === 'info' ? 'materials' : 'acceptance')}
                            className="flex-[1.5] rounded-xl h-11 text-[11px] font-black bg-blue-600 text-white shadow-md active:scale-95 shadow-blue-100"
                        >
                            {activeTab === 'info' ? 'SANG VẬT TƯ' : (activeTab === 'materials' ? 'SANG NGHIỆM THU' : 'XONG')} &rarr;
                        </Button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <div className="flex gap-2 flex-1 sm:flex-none">
                            <Button variant="ghost" onClick={() => onOpenChange(false)} className="flex-1 sm:flex-none rounded-xl h-11 text-[11px] font-black text-slate-400 hover:bg-slate-50 uppercase">Đóng</Button>
                            <Button 
                                onClick={() => handleSave(activeTab === 'acceptance' ? 'completed' : undefined)} 
                                disabled={loading} 
                                className={cn(
                                    "flex-[2.5] sm:flex-none rounded-xl h-11 px-8 shadow-md shadow-emerald-100 text-[11px] font-black uppercase transition-all",
                                    activeTab === 'acceptance' ? "bg-blue-700 hover:bg-blue-800" : "bg-emerald-600 hover:bg-emerald-700"
                                )}
                            >
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                <Save className="w-4 h-4 mr-2" /> 
                                {activeTab === 'acceptance' ? 'Hoàn thiện & Lưu' : 'Lưu phiếu'}
                            </Button>
                        </div>

                        <div className="hidden sm:flex gap-2">
                            {activeTab !== 'info' && (
                                <Button variant="ghost" onClick={() => setActiveTab(activeTab === 'materials' ? 'info' : 'materials')} className="rounded-xl h-11 text-xs font-bold px-3">
                                    &larr; Quay lại
                                </Button>
                            )}
                            {activeTab !== 'acceptance' && (
                                <Button
                                    onClick={() => setActiveTab(activeTab === 'info' ? 'materials' : 'acceptance')}
                                    className="rounded-xl h-11 text-xs font-bold bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-100 px-4"
                                >
                                    {activeTab === 'info' ? 'Tiếp theo' : 'Nghiệm thu'} &rarr;
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
