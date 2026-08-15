"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
    Loader2, Plus, Trash2, Upload, UserPlus, Settings2, Eraser,
    FileText, Image as ImageIcon, Building2, Check, AlertCircle,
    ChevronRight, Globe, Layers, Pencil, Copy, Type, EyeOff
} from "lucide-react"
import { supabase } from "@/lib/supabaseClient"
import { uploadToSupabase } from "@/lib/supabaseStorage"
import { optimizeImage } from "@/lib/imageOptimizer"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import NextImage from "next/image"
import { useAllReportConfigs, ReportConfig, DEFAULT_CONFIG } from "@/hooks/useReportConfig"

interface Signer {
    id: string; department: string; role: string; name: string; signature_url?: string; company_name?: string
}
interface ReportSettingsDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    onUpdate?: () => void
    projects?: string[] // list of project names from the app
}

const ROLES = [
    "Giám đốc",
    "TP. Kỹ thuật",
    "Kế toán",
    "Cht / Trưởng ca / Đội trưởng",
    "Tổ trưởng / Trưởng ca sửa chữa",
    "Thủ kho",
    "Khác"
]
const COMPANIES = ["VINCONS", "VINALPHA"]

type Tab = 'ticket' | 'signers'

export function ReportSettingsDialog({ open, onOpenChange, onUpdate, projects = [] }: ReportSettingsDialogProps) {
    const [activeTab, setActiveTab] = useState<Tab>('ticket')
    const canvasRef = useRef<HTMLCanvasElement>(null)

    // ─── Signers ───
    const [signersLoading, setSignersLoading] = useState(false)
    const [signers, setSigners] = useState<Signer[]>([])
    const [newSigner, setNewSigner] = useState({ department: "", role: ROLES[0], name: "", company_name: "VINCONS" })
    const [editingSignerId, setEditingSignerId] = useState<string | null>(null)
    const [isProcessing, setIsProcessing] = useState(false)

    // ─── Multi-config state ───
    const { configs, loading: configsLoading, saveConfig, deleteConfig, refetch } = useAllReportConfigs()
    const [selectedKey, setSelectedKey] = useState<string>('GLOBAL')
    const [editingConfig, setEditingConfig] = useState<ReportConfig>({ ...DEFAULT_CONFIG })
    const [isSaving, setIsSaving] = useState(false)
    const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle')
    const [isUploadingLogo, setIsUploadingLogo] = useState(false)
    const logoInputRef = useRef<HTMLInputElement>(null)

    // New project form
    const [isAddingProject, setIsAddingProject] = useState(false)
    const [newProjectKey, setNewProjectKey] = useState('')
    const [newProjectDisplay, setNewProjectDisplay] = useState('')

    // ─── Init ───
    useEffect(() => {
        if (open) {
            fetchSigners()
            refetch()
        }
    }, [open])

    // Sync editing config when selection changes or configs load
    useEffect(() => {
        const found = configs.find(c => c.project_key === selectedKey)
        if (found) {
            setEditingConfig({ ...found })
        } else if (selectedKey === 'GLOBAL') {
            setEditingConfig({ ...DEFAULT_CONFIG })
        }
    }, [selectedKey, configs])

    // ─── Signers ───
    const fetchSigners = async () => {
        setSignersLoading(true)
        const { data, error } = await supabase.from('report_signers').select('*').order('department')
        if (!error && data) setSigners(data)
        setSignersLoading(false)
    }
    const handleAddSigner = async () => {
        if (!newSigner.department || !newSigner.name || !newSigner.role) return
        setSignersLoading(true)
        
        // Logic: Company name is for 'Tổ trưởng / Trưởng ca sửa chữa' and 'Thủ kho'
        const isCompanySensitive = newSigner.role === "Tổ trưởng / Trưởng ca sửa chữa" || newSigner.role === "Thủ kho";
        
        // Clean name (remove everything after first dash and trim)
        const nameOnly = newSigner.name.split(' - ')[0].trim();

        const signerData = {
            ...newSigner,
            name: nameOnly,
            company_name: isCompanySensitive ? newSigner.company_name : null
        };

        let error;
        if (editingSignerId) {
            const { error: err } = await supabase.from('report_signers').update(signerData).eq('id', editingSignerId)
            error = err
        } else {
            const { error: err } = await supabase.from('report_signers').insert([signerData])
            error = err
        }
        
        if (!error) {
            setNewSigner({ ...newSigner, name: "", department: editingSignerId ? "" : newSigner.department })
            setEditingSignerId(null)
            fetchSigners()
            if (onUpdate) onUpdate()
        } else alert("Lỗi: " + error.message)
        setSignersLoading(false)
    }
    const handleEditSigner = (signer: Signer) => {
        setNewSigner({
            department: signer.department,
            role: signer.role,
            name: signer.name,
            company_name: signer.company_name || "VINCONS"
        })
        setEditingSignerId(signer.id)
    }
    const handleCancelEdit = () => {
        setNewSigner({ department: "", role: ROLES[0], name: "", company_name: "VINCONS" })
        setEditingSignerId(null)
    }
    const handleDeleteSigner = async (id: string) => {
        if (!confirm("Xóa người ký này?")) return
        setSignersLoading(true)
        await supabase.from('report_signers').delete().eq('id', id)
        fetchSigners()
        if (onUpdate) onUpdate()
        setSignersLoading(false)
    }
    const processSignatureImage = (file: File): Promise<Blob> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = (e) => {
                const img = new Image()
                img.onload = () => {
                    const canvas = canvasRef.current
                    if (!canvas) return reject("No canvas")
                    const ctx = canvas.getContext('2d', { willReadFrequently: true })
                    if (!ctx) return reject("No context")
                    canvas.width = img.width
                    canvas.height = img.height
                    ctx.drawImage(img, 0, 0)
                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
                    const d = imageData.data
                    for (let i = 0; i < d.length; i += 4) {
                        const b = (d[i] + d[i + 1] + d[i + 2]) / 3
                        if (b > 200) d[i + 3] = 0
                        else { d[i] = Math.max(0, d[i] - 50); d[i + 1] = Math.max(0, d[i + 1] - 50); d[i + 2] = Math.max(0, d[i + 2] - 50) }
                    }
                    ctx.putImageData(imageData, 0, 0)
                    canvas.toBlob(b => b ? resolve(b) : reject("Blob failed"), 'image/png')
                }
                img.src = e.target?.result as string
            }
            reader.readAsDataURL(file)
        })
    }
    const handleUploadSignature = async (signerId: string, file: File) => {
        setIsProcessing(true)
        try {
            const blob = await processSignatureImage(file)
            const fileName = `signatures/sig_${signerId}_${Date.now()}.png`
            const publicUrl = await uploadToSupabase(blob, fileName)
            const { error: upd } = await supabase.from('report_signers').update({ signature_url: publicUrl }).eq('id', signerId)
            if (upd) throw upd
            fetchSigners(); if (onUpdate) onUpdate()
        } catch (err: any) { alert("Lỗi chữ ký: " + err.message) }
        finally { setIsProcessing(false) }
    }

    // ─── Config ───
    const handleUploadLogo = async (file: File) => {
        setIsUploadingLogo(true)
        try {
            // Optimize logo before upload
            const optimizedBlob = await optimizeImage(file, 600, 0.8)
            const fileName = `logos/logo_report_${editingConfig.project_key}_${Date.now()}.webp`
            const publicUrl = await uploadToSupabase(optimizedBlob, fileName)
            setEditingConfig(prev => ({ ...prev, logo_url: publicUrl }))
        } catch (err: any) { alert("Lỗi upload logo: " + err.message) }
        finally { setIsUploadingLogo(false) }
    }

    const handleSave = async () => {
        setIsSaving(true)
        setSaveStatus('idle')
        const ok = await saveConfig(editingConfig)
        setSaveStatus(ok ? 'success' : 'error')
        setIsSaving(false)
        if (ok && onUpdate) onUpdate()
        setTimeout(() => setSaveStatus('idle'), 3000)
    }

    const handleAddProject = () => {
        if (!newProjectKey.trim()) return
        const key = newProjectKey.trim().replace(/\s+/g, '_')
        const newConfig: ReportConfig = {
            ...DEFAULT_CONFIG,
            project_key: key,
            display_name: newProjectDisplay || key,
        }
        // Optimistically go to edit this new config
        setEditingConfig(newConfig)
        setSelectedKey(key)
        setIsAddingProject(false)
        setNewProjectKey('')
        setNewProjectDisplay('')
    }

    const handleDuplicateConfig = () => {
        // Pre-fill form for global as basis for a new config
        setIsAddingProject(true)
        setNewProjectKey('')
        setNewProjectDisplay('')
    }

    const handleDeleteProjectConfig = async (key: string) => {
        if (!confirm(`Xóa cài đặt cho "${key}"? Phiếu của dự án này sẽ dùng cài đặt mặc định.`)) return
        await deleteConfig(key)
        setSelectedKey('GLOBAL')
    }

    const tabs = [
        { id: 'ticket' as Tab, label: 'Cài đặt Phiếu', icon: FileText },
        { id: 'signers' as Tab, label: 'Người ký', icon: UserPlus },
    ]

    const allProjectKeys = ['GLOBAL', ...configs.filter(c => c.project_key !== 'GLOBAL').map(c => c.project_key)]
    const getConfigLabel = (key: string) => {
        const c = configs.find(c => c.project_key === key)
        if (key === 'GLOBAL') return c?.display_name || 'Mặc định (tất cả dự án)'
        return c?.display_name || key
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[960px] max-h-[92vh] overflow-hidden flex flex-col rounded-3xl p-0 border-none shadow-2xl">
                {/* Header */}
                <DialogHeader className="p-6 pb-0 bg-slate-900 text-white shrink-0">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-blue-500/20 rounded-xl">
                            <Settings2 className="w-5 h-5 text-blue-400" />
                        </div>
                        <div>
                            <DialogTitle className="text-xl">Cài đặt Báo cáo & Chữ ký</DialogTitle>
                            <DialogDescription className="text-slate-400">
                                Tùy chỉnh phiếu in theo từng dự án / công ty.
                            </DialogDescription>
                        </div>
                    </div>
                    <div className="flex gap-1 border-b border-white/10">
                        {tabs.map(tab => (
                            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                                className={cn(
                                    "flex items-center gap-2 px-5 py-2.5 text-sm font-semibold transition-all rounded-t-xl",
                                    activeTab === tab.id ? "bg-white text-slate-900" : "text-slate-400 hover:text-white hover:bg-white/10"
                                )}>
                                <tab.icon className="w-4 h-4" />{tab.label}
                            </button>
                        ))}
                    </div>
                </DialogHeader>

                {/* Content */}
                <div className="flex-1 overflow-hidden flex bg-white">

                    {/* ══════════════ TAB: CÀI ĐẶT PHIẾU ══════════════ */}
                    {activeTab === 'ticket' && (
                        <div className="flex flex-1 overflow-hidden">

                            {/* Left sidebar: Project list */}
                            <div className="w-64 shrink-0 border-r bg-slate-50 flex flex-col overflow-hidden">
                                <div className="p-3 border-b bg-white">
                                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Dự án / Công ty</p>
                                </div>
                                <div className="flex-1 overflow-y-auto py-2">
                                    {/* GLOBAL entry */}
                                    {['GLOBAL', ...configs.filter(c => c.project_key !== 'GLOBAL').map(c => c.project_key)].map(key => (
                                        <button
                                            key={key}
                                            onClick={() => setSelectedKey(key)}
                                            className={cn(
                                                "w-full text-left px-3 py-2.5 flex items-center gap-2.5 group transition-colors",
                                                selectedKey === key
                                                    ? "bg-blue-50 text-blue-700"
                                                    : "hover:bg-slate-100 text-slate-700"
                                            )}
                                        >
                                            {key === 'GLOBAL'
                                                ? <Globe className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                                                : <Building2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />}
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-bold truncate">{getConfigLabel(key)}</p>
                                                {key !== 'GLOBAL' && (
                                                    <p className="text-[10px] text-slate-400 truncate">{key}</p>
                                                )}
                                            </div>
                                            {selectedKey === key && <ChevronRight className="w-3 h-3 shrink-0" />}
                                        </button>
                                    ))}
                                </div>

                                {/* Add project button */}
                                <div className="p-3 border-t bg-white space-y-1.5">
                                    {isAddingProject ? (
                                        <div className="space-y-2">
                                            <Input
                                                placeholder="VD: Vinalpha (slug)"
                                                value={newProjectKey}
                                                onChange={e => setNewProjectKey(e.target.value)}
                                                className="h-8 text-xs rounded-lg"
                                                autoFocus
                                            />
                                            <Input
                                                placeholder="Tên hiển thị..."
                                                value={newProjectDisplay}
                                                onChange={e => setNewProjectDisplay(e.target.value)}
                                                className="h-8 text-xs rounded-lg"
                                                onKeyDown={e => e.key === 'Enter' && handleAddProject()}
                                            />
                                            <div className="flex gap-1">
                                                <Button size="sm" onClick={handleAddProject} disabled={!newProjectKey.trim()}
                                                    className="flex-1 h-7 text-xs rounded-lg bg-blue-600 hover:bg-blue-700">
                                                    <Check className="w-3 h-3 mr-1" /> Tạo
                                                </Button>
                                                <Button size="sm" variant="ghost" onClick={() => { setIsAddingProject(false); setNewProjectKey(''); setNewProjectDisplay('') }}
                                                    className="h-7 text-xs rounded-lg">
                                                    Hủy
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <Button size="sm" variant="outline" onClick={() => setIsAddingProject(true)}
                                            className="w-full h-8 text-xs rounded-lg gap-1.5 border-dashed">
                                            <Plus className="w-3.5 h-3.5" /> Thêm dự án
                                        </Button>
                                    )}
                                </div>
                            </div>

                            {/* Right: Config editor */}
                            <div className="flex-1 overflow-y-auto">
                                {configsLoading ? (
                                    <div className="flex justify-center items-center h-full">
                                        <Loader2 className="w-8 h-8 animate-spin text-slate-300" />
                                    </div>
                                ) : (
                                    <div className="p-5 space-y-5">

                                        {/* Config header */}
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                                    {selectedKey === 'GLOBAL'
                                                        ? <Globe className="w-4 h-4 text-slate-400" />
                                                        : <Building2 className="w-4 h-4 text-blue-500" />}
                                                    {editingConfig.display_name || getConfigLabel(selectedKey)}
                                                </h3>
                                                {selectedKey === 'GLOBAL' ? (
                                                    <p className="text-xs text-slate-400 mt-0.5">Áp dụng cho tất cả dự án không có cài đặt riêng</p>
                                                ) : (
                                                    <p className="text-xs text-slate-400 mt-0.5">
                                                        Áp dụng khi dự án của máy chứa từ khóa: <code className="bg-slate-100 px-1 rounded">{selectedKey}</code>
                                                    </p>
                                                )}
                                            </div>
                                            {selectedKey !== 'GLOBAL' && (
                                                <Button size="sm" variant="ghost" onClick={() => handleDeleteProjectConfig(selectedKey)}
                                                    className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs gap-1.5">
                                                    <Trash2 className="w-3.5 h-3.5" /> Xóa cài đặt này
                                                </Button>
                                            )}
                                        </div>

                                        {/* Display name (for non-global) */}
                                        {selectedKey !== 'GLOBAL' && (
                                            <div className="space-y-1.5 p-3 bg-amber-50 rounded-xl border border-amber-100">
                                                <Label className="text-xs font-semibold text-amber-700">Tên hiển thị (label dự án)</Label>
                                                <Input
                                                    value={editingConfig.display_name || ''}
                                                    onChange={e => setEditingConfig(prev => ({ ...prev, display_name: e.target.value }))}
                                                    className="rounded-lg text-sm"
                                                    placeholder="VD: Vinalpha - TP.HCM"
                                                />
                                                <p className="text-[10px] text-amber-600">
                                                    Phiếu của máy thuộc dự án có tên chứa "<strong>{selectedKey}</strong>" sẽ dùng logo/tên công ty này.
                                                </p>
                                            </div>
                                        )}

                                        {/* Logo */}
                                        <section className="space-y-2">
                                            <div className="flex items-center gap-2">
                                                <ImageIcon className="w-4 h-4 text-blue-500" />
                                                <h4 className="text-sm font-bold text-slate-800">Logo</h4>
                                            </div>
                                            <div className="flex items-start gap-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                                                <div className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-200 bg-white flex items-center justify-center overflow-hidden relative shrink-0">
                                                    {editingConfig.logo_url ? (
                                                        <NextImage src={editingConfig.logo_url} alt="Logo" fill className="object-contain p-1.5" unoptimized />
                                                    ) : (
                                                        <ImageIcon className="w-6 h-6 text-slate-300" />
                                                    )}
                                                </div>
                                                <div className="flex-1 space-y-2">
                                                    <p className="text-xs text-slate-500">Logo in trên góc trái phiếu BM01 và BM02. Nên dùng PNG nền trong.</p>
                                                    <div className="flex gap-2 flex-wrap">
                                                        <Button size="sm" variant="outline" onClick={() => logoInputRef.current?.click()}
                                                            disabled={isUploadingLogo} className="rounded-lg gap-1.5 text-xs h-8">
                                                            {isUploadingLogo ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                                                            Upload mới
                                                        </Button>
                                                        <Button size="sm" variant="ghost" onClick={() => setEditingConfig(prev => ({ ...prev, logo_url: '/logo_vincons.png' }))}
                                                            className="rounded-lg gap-1.5 text-xs h-8 text-slate-500">
                                                            <Eraser className="w-3 h-3" /> Dùng mặc định
                                                        </Button>
                                                    </div>
                                                    <input ref={logoInputRef} type="file" accept="image/*" className="hidden"
                                                        onChange={e => e.target.files?.[0] && handleUploadLogo(e.target.files[0])} />
                                                </div>
                                            </div>
                                        </section>

                                        {/* Company info */}
                                        <section className="space-y-2">
                                            <div className="flex items-center gap-2">
                                                <Building2 className="w-4 h-4 text-blue-500" />
                                                <h4 className="text-sm font-bold text-slate-800">Thông tin Công ty</h4>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                                                <div className="space-y-1 sm:col-span-2">
                                                    <Label className="text-xs font-semibold text-slate-500">Tên công ty (xuống dòng bằng Enter)</Label>
                                                    <textarea rows={2} className="w-full px-3 py-2 rounded-lg border border-input bg-white text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none font-bold uppercase"
                                                        value={editingConfig.company_name}
                                                        onChange={e => setEditingConfig(prev => ({ ...prev, company_name: e.target.value }))} />
                                                </div>
                                                <div className="space-y-1">
                                                    <Label className="text-xs font-semibold text-slate-500">Phòng / Ban</Label>
                                                    <Input value={editingConfig.department_name}
                                                        onChange={e => setEditingConfig(prev => ({ ...prev, department_name: e.target.value }))}
                                                        className="rounded-lg uppercase font-bold text-sm" />
                                                </div>
                                            </div>
                                        </section>

                                        {/* BM01 + BM02 side by side */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <section className="space-y-2">
                                                <div className="flex items-center gap-2">
                                                    <FileText className="w-4 h-4 text-emerald-500" />
                                                    <h4 className="text-sm font-bold text-slate-800">BM01</h4>
                                                </div>
                                                <div className="space-y-2 p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                                                    <div className="space-y-1">
                                                        <Label className="text-[10px] font-semibold text-slate-500">Tiêu đề phiếu</Label>
                                                        <Input value={editingConfig.bm01_title}
                                                            onChange={e => setEditingConfig(prev => ({ ...prev, bm01_title: e.target.value }))}
                                                            className="rounded-lg font-bold uppercase text-xs h-8" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label className="text-[10px] font-semibold text-slate-500">Mã biểu mẫu</Label>
                                                        <Input value={editingConfig.bm01_form_code}
                                                            onChange={e => setEditingConfig(prev => ({ ...prev, bm01_form_code: e.target.value }))}
                                                            className="rounded-lg font-bold text-xs h-8" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label className="text-[10px] font-semibold text-slate-500">Nhãn dự án (góc phải)</Label>
                                                        <Input value={editingConfig.bm01_project_label}
                                                            onChange={e => setEditingConfig(prev => ({ ...prev, bm01_project_label: e.target.value }))}
                                                            className="rounded-lg font-bold text-xs h-8" />
                                                    </div>
                                                </div>
                                            </section>

                                            <section className="space-y-2">
                                                <div className="flex items-center gap-2">
                                                    <FileText className="w-4 h-4 text-blue-500" />
                                                    <h4 className="text-sm font-bold text-slate-800">BM02</h4>
                                                </div>
                                                <div className="space-y-2 p-3 bg-blue-50 rounded-xl border border-blue-100">
                                                    <div className="space-y-1">
                                                        <Label className="text-[10px] font-semibold text-slate-500">Tiêu đề phiếu</Label>
                                                        <Input value={editingConfig.bm02_title}
                                                            onChange={e => setEditingConfig(prev => ({ ...prev, bm02_title: e.target.value }))}
                                                            className="rounded-lg font-bold uppercase text-xs h-8" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label className="text-[10px] font-semibold text-slate-500">Mã biểu mẫu</Label>
                                                        <Input value={editingConfig.bm02_form_code}
                                                            onChange={e => setEditingConfig(prev => ({ ...prev, bm02_form_code: e.target.value }))}
                                                            className="rounded-lg font-bold text-xs h-8" />
                                                    </div>
                                                </div>
                                            </section>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ══════════════ TAB: NGƯỜI KÝ ══════════════ */}
                    {activeTab === 'signers' && (
                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            
                            <div className="bg-slate-50 p-4 rounded-2xl border border-dashed border-slate-300 space-y-4">
                                <h3 className="text-sm font-bold text-slate-700 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <UserPlus className="w-4 h-4" /> 
                                        {editingSignerId ? 'Chỉnh sửa người ký' : 'Thêm người ký mới'}
                                    </div>
                                    {editingSignerId && (
                                        <Button variant="ghost" size="sm" onClick={handleCancelEdit} className="h-6 text-[10px] text-slate-400 hover:text-slate-600">
                                            Hủy chỉnh sửa
                                        </Button>
                                    )}
                                </h3>
                                <div className="flex flex-col sm:flex-row gap-3">
                                    {(newSigner.role === "Tổ trưởng / Trưởng ca sửa chữa" || newSigner.role === "Thủ kho") && (
                                        <div className="w-full sm:w-1/5 space-y-1.5 animate-in fade-in slide-in-from-left-2 duration-300">
                                            <Label className="text-xs text-slate-500">Pháp nhân</Label>
                                            <select className="w-full h-10 px-3 rounded-xl border-2 border-blue-200 bg-white text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                value={newSigner.company_name} onChange={e => setNewSigner({ ...newSigner, company_name: e.target.value })}>
                                                <option value="">(Để trống)</option>
                                                {COMPANIES.map(c => <option key={c} value={c}>{c}</option>)}
                                            </select>
                                        </div>
                                    )}
                                    <div className="w-full sm:w-1/3 flex-1 space-y-1.5">
                                        <Label className="text-xs text-slate-500">Bộ phận / Dự án</Label>
                                        <Input placeholder="VD: Trạm bê tông-Cổ Loa" value={newSigner.department}
                                            onChange={e => {
                                                const val = e.target.value;
                                                let autoComp = newSigner.company_name;
                                                const isCompanySensitive = newSigner.role === "Tổ trưởng / Trưởng ca sửa chữa" || newSigner.role === "Thủ kho";
                                                if (isCompanySensitive && (!newSigner.company_name || newSigner.company_name === "")) {
                                                  if (val.toUpperCase().includes("VINCONS")) autoComp = "VINCONS";
                                                  else if (val.toUpperCase().includes("VINALPHA")) autoComp = "VINALPHA";
                                                }
                                                setNewSigner({ ...newSigner, department: val, company_name: autoComp });
                                            }} className="rounded-xl border-slate-200" />
                                    </div>
                                    <div className="w-full sm:w-1/5 space-y-1.5">
                                        <Label className="text-xs text-slate-500">Chức vụ</Label>
                                        <select className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                            value={newSigner.role} onChange={e => setNewSigner({ ...newSigner, role: e.target.value })}>
                                            {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                                        </select>
                                    </div>
                                    <div className="w-full sm:w-1/5 space-y-1.5">
                                        <Label className="text-xs text-slate-500">Họ và tên</Label>
                                        <Input placeholder="VD: Nguyễn Văn A" value={newSigner.name}
                                            onChange={e => setNewSigner({ ...newSigner, name: e.target.value })} className="rounded-xl border-slate-200"
                                            onKeyDown={e => e.key === 'Enter' && handleAddSigner()} />
                                    </div>
                                </div>
                                <Button onClick={handleAddSigner} disabled={signersLoading || !newSigner.name || !newSigner.department || !newSigner.role}
                                    className={cn("w-full text-white rounded-xl transition-all", 
                                        editingSignerId ? "bg-amber-600 hover:bg-amber-700" : "bg-blue-600 hover:bg-blue-700"
                                    )}>
                                    {signersLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : (editingSignerId ? <Pencil className="w-4 h-4 mr-2" /> : <Plus className="w-4 h-4 mr-2" />)}
                                    {editingSignerId ? 'Cập nhật thay đổi' : 'Xác nhận thêm'}
                                </Button>
                            </div>

                            <div className="space-y-3">
                                <h3 className="text-sm font-bold text-slate-700">Danh sách người ký ({signers.length})</h3>
                                {signersLoading && signers.length === 0 ? (
                                    <div className="flex justify-center py-10"><Loader2 className="w-8 h-8 animate-spin text-slate-300" /></div>
                                ) : (
                                    <div className="divide-y border rounded-2xl overflow-hidden">
                                        {/* Header Row for columns */}
                                        <div className="bg-slate-100 p-2 flex text-[10px] font-black text-slate-500 uppercase tracking-widest border-b">
                                            <div className="w-[180px] shrink-0 pl-2">Họ tên</div>
                                            <div className="w-[200px] shrink-0">Chức vụ / Pháp nhân</div>
                                            <div className="flex-1 min-w-0">Bộ phận / Dự án</div>
                                            <div className="w-[200px] shrink-0 text-right pr-2">Thao tác & Chữ ký</div>
                                        </div>

                                        {signers.map(signer => (
                                            <div key={signer.id} className="p-4 flex items-center gap-4 bg-white hover:bg-slate-50/50 transition-colors border-b last:border-0">
                                                {/* Column 1: Name */}
                                                <div className="w-[180px] shrink-0">
                                                    <p className="font-bold text-slate-800 truncate" title={signer.name || ""}>
                                                        {(signer.name || "").split(' - ')[0]}
                                                    </p>
                                                </div>

                                                {/* Column 2: Role & Company */}
                                                <div className="w-[200px] shrink-0 space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 bg-slate-50 text-slate-500 font-medium border-slate-200">
                                                            {signer.role}
                                                        </Badge>
                                                    </div>
                                                    {signer.company_name && (
                                                        <Badge className={cn("text-[9px] px-1.5 py-0 h-4 border-none font-black",
                                                            signer.company_name === 'VINCONS' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'
                                                        )}>
                                                            {signer.company_name}
                                                        </Badge>
                                                    )}
                                                </div>

                                                {/* Column 3: Department */}
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-[10px] text-slate-500 font-semibold tracking-tight uppercase leading-tight bg-slate-50 p-1.5 rounded-lg border border-slate-100 truncate" title={signer.department || "Chung"}>
                                                        {signer.department || "Chung"}
                                                    </p>
                                                </div>

                                                {/* Column 4: Actions & Signature */}
                                                <div className="w-[200px] shrink-0 flex items-center justify-end gap-2">
                                                    
                                                    {/* Signer overrides */}
                                                    <div className="flex gap-0.5 items-center bg-slate-50 border border-slate-200 p-0.5 rounded-lg shadow-inner">
                                                        <Button variant="ghost" size="icon"
                                                            onClick={() => {
                                                                const current = editingConfig.signer_overrides?.[signer.id]?.hide_signature || false;
                                                                setEditingConfig(prev => ({
                                                                    ...prev,
                                                                    signer_overrides: {
                                                                        ...prev.signer_overrides,
                                                                        [signer.id]: {
                                                                            ...(prev.signer_overrides?.[signer.id] || {}),
                                                                            hide_signature: !current
                                                                        }
                                                                    }
                                                                }))
                                                            }}
                                                            className={cn("h-8 w-8 rounded-md transition-colors", editingConfig.signer_overrides?.[signer.id]?.hide_signature ? "text-slate-300" : "text-emerald-600 bg-emerald-100 hover:bg-emerald-200 hover:text-emerald-700")}
                                                            title={editingConfig.signer_overrides?.[signer.id]?.hide_signature ? "Chữ ký đang bị ẩn. Nhấn để hiện." : "Đang hiện chữ ký. Nhấn để ẩn."}
                                                        >
                                                            {editingConfig.signer_overrides?.[signer.id]?.hide_signature ? <EyeOff className="w-3.5 h-3.5" /> : <ImageIcon className="w-4 h-4" />}
                                                        </Button>
                                                        
                                                        <Button variant="ghost" size="icon"
                                                            onClick={() => {
                                                                const current = editingConfig.signer_overrides?.[signer.id]?.hide_name || false;
                                                                setEditingConfig(prev => ({
                                                                    ...prev,
                                                                    signer_overrides: {
                                                                        ...prev.signer_overrides,
                                                                        [signer.id]: {
                                                                            ...(prev.signer_overrides?.[signer.id] || {}),
                                                                            hide_name: !current
                                                                        }
                                                                    }
                                                                }))
                                                            }}
                                                            className={cn("h-8 w-8 rounded-md transition-colors", editingConfig.signer_overrides?.[signer.id]?.hide_name ? "text-slate-300" : "text-emerald-600 bg-emerald-100 hover:bg-emerald-200 hover:text-emerald-700")}
                                                            title={editingConfig.signer_overrides?.[signer.id]?.hide_name ? "Họ tên đang bị ẩn. Nhấn để hiện." : "Đang hiện họ tên. Nhấn để ẩn."}
                                                        >
                                                            {editingConfig.signer_overrides?.[signer.id]?.hide_name ? <EyeOff className="w-3.5 h-3.5" /> : <Type className="w-4 h-4" />}
                                                        </Button>
                                                    </div>

                                                    <Button variant="ghost" size="icon" onClick={() => handleEditSigner(signer)}
                                                        className="text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg h-9 w-9">
                                                        <Pencil className="w-4 h-4" />
                                                    </Button>
                                                    
                                                    <div className="relative group">
                                                        <div className={cn("w-20 h-10 rounded-lg border-2 border-dashed flex items-center justify-center overflow-hidden bg-slate-50 group-hover:bg-white shadow-inner",
                                                            signer.signature_url ? "border-emerald-200" : "border-slate-200")}>
                                                            {signer.signature_url ? (
                                                                <div className="relative w-full h-full p-1">
                                                                    <NextImage src={signer.signature_url} alt="Sig" fill className="object-contain" unoptimized />
                                                                </div>
                                                            ) : <ImageIcon className="w-4 h-4 text-slate-300" />}
                                                        </div>
                                                        <Label htmlFor={`upload-${signer.id}`}
                                                            className="absolute inset-0 cursor-pointer flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg">
                                                            <Upload className="w-4 h-4 text-white" />
                                                        </Label>
                                                        <input id={`upload-${signer.id}`} type="file" accept="image/*" className="hidden" disabled={isProcessing}
                                                            onChange={e => e.target.files?.[0] && handleUploadSignature(signer.id, e.target.files[0])} />
                                                    </div>

                                                    <Button variant="ghost" size="icon" onClick={() => handleDeleteSigner(signer.id)}
                                                        className="text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg h-10 w-10">
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                        {signers.length === 0 && (
                                            <div className="p-8 text-center text-slate-400 text-sm">Chưa có người ký nào.</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <DialogFooter className="p-4 bg-slate-50 border-t shrink-0 flex flex-row items-center justify-between gap-3">
                    <div className="flex-1">
                        {saveStatus === 'success' && (
                            <span className="text-sm text-emerald-600 font-semibold flex items-center gap-1.5">
                                <Check className="w-4 h-4" /> Đã lưu thành công!
                            </span>
                        )}
                        {saveStatus === 'error' && (
                            <span className="text-sm text-red-600 font-semibold flex items-center gap-1.5">
                                <AlertCircle className="w-4 h-4" /> Lỗi lưu. Đã cache local.
                            </span>
                        )}
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl px-6">Đóng</Button>
                        <Button onClick={handleSave} disabled={isSaving || configsLoading}
                            className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-6 gap-2">
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            Lưu cài đặt
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
            <canvas ref={canvasRef} className="hidden" />
        </Dialog>
    )
}
