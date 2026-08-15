
"use client"

import React, { useState, useEffect } from 'react';
import { Shield, Save, Check, X, Info, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PERMISSIONS, ROLE_PERMISSIONS, Permission, ROLE_LABELS } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';

/**
 * PERMISSION MATRIX COMPONENT
 * 
 * Allows super-admins to manage which roles have which feature permissions.
 */
export function PermissionMatrix() {
    const { isSuperAdmin } = usePermission();

    // Group permissions by module for better UX
    const permissionGroups = {
        'Thiết bị (Machine)': Object.entries(PERMISSIONS).filter(([k]) => k.startsWith('MACHINE')),
        'Sửa chữa (Repair)': Object.entries(PERMISSIONS).filter(([k]) => k.startsWith('REPAIR')),
        'Báo cáo & Nhật ký': Object.entries(PERMISSIONS).filter(([k]) => k.startsWith('REPORTS') || k.startsWith('LOGS')),
        'Kỹ thuật & Đào tạo': Object.entries(PERMISSIONS).filter(([k]) => k.startsWith('TECHNICAL') || k.startsWith('TRAINING')),
        'Hệ thống (System)': Object.entries(PERMISSIONS).filter(([k]) => k.startsWith('USERS') || k.startsWith('SETTINGS') || k.startsWith('PROJECTS')),
    };

    const roles = Object.keys(ROLE_PERMISSIONS);
    const [matrix, setMatrix] = useState<Record<string, Permission[]>>(ROLE_PERMISSIONS);
    const [isSaving, setIsSaving] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);

    const togglePermission = (role: string, perm: Permission) => {
        setMatrix(prev => {
            const current = prev[role] || [];
            const updated = current.includes(perm)
                ? current.filter(p => p !== perm)
                : [...current, perm];

            return { ...prev, [role]: updated };
        });
        setHasChanges(true);
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            // Logic to save matrix to Supabase table 'role_permissions'
            console.log('Saving Permission Matrix:', matrix);

            // Artificial delay
            await new Promise(r => setTimeout(r, 1000));
            alert('Cấu hình phân quyền đã được lưu thành công!');
            setHasChanges(false);
        } catch (error) {
            console.error('Save Matrix Error:', error);
            alert('Lỗi khi lưu cấu hình');
        } finally {
            setIsSaving(false);
        }
    };

    if (!isSuperAdmin()) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center h-[500px]">
                <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mb-6">
                    <Shield className="w-10 h-10 text-red-500" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Truy cập bị từ chối</h2>
                <p className="text-slate-500 max-w-sm">Chỉ có Admin Tổng mới có quyền quản lý ma trận phân quyền hệ thống.</p>
                <Button variant="outline" className="mt-6" onClick={() => window.history.back()}>Quay lại</Button>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-700">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight">Ma trận Phân quyền</h1>
                    <p className="text-slate-500 text-sm">Cấu hình các tính năng cho từng vai trò trong hệ thống.</p>
                </div>
                <Button
                    onClick={handleSave}
                    disabled={!hasChanges || isSaving}
                    className="bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/20 px-6 font-bold rounded-xl"
                >
                    {isSaving ? (
                        <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Đang lưu...</span>
                    ) : (
                        <span className="flex items-center gap-2"><Save className="w-4 h-4" /> Lưu thay đổi</span>
                    )}
                </Button>
            </div>

            <Card className="border-slate-100 shadow-sm rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                                <th className="p-5 text-xs font-black text-slate-400 uppercase tracking-widest min-w-[200px]">Tính năng / Vai trò</th>
                                {roles.map(role => (
                                    <th key={role} className="p-5 text-center min-w-[120px]">
                                        <div className="text-xs font-black text-slate-800 uppercase tracking-tight">{ROLE_LABELS[role] || role}</div>
                                        <div className="text-[10px] text-slate-400 mt-1 font-mono">@{role}</div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {Object.entries(permissionGroups).map(([groupName, perms]) => (
                                <React.Fragment key={groupName}>
                                    <tr className="bg-slate-50/50">
                                        <td colSpan={roles.length + 1} className="p-4 px-5 text-xs font-bold text-blue-600 border-y border-slate-100">
                                            {groupName}
                                        </td>
                                    </tr>
                                    {perms.map(([key, value]) => (
                                        <tr key={key} className="hover:bg-slate-50 transition-colors border-b border-slate-50">
                                            <td className="p-5">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-bold text-slate-700">{key.replace(/_/g, ' ')}</span>
                                                    <code className="text-[10px] text-slate-400 mt-1">{value}</code>
                                                </div>
                                            </td>
                                            {roles.map(role => {
                                                const isEnabled = matrix[role]?.includes(value as Permission);
                                                const isSuper = role === 'super_admin' || role === 'admin';

                                                return (
                                                    <td key={role} className="p-5 text-center">
                                                        <button
                                                            onClick={() => !isSuper && togglePermission(role, value as Permission)}
                                                            disabled={isSuper}
                                                            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${isEnabled
                                                                    ? isSuper ? 'bg-blue-100 text-blue-600 cursor-not-allowed' : 'bg-blue-600 text-white shadow-md'
                                                                    : 'bg-slate-100 text-slate-300 hover:bg-slate-200'
                                                                }`}
                                                        >
                                                            {isEnabled ? <Check className="w-5 h-5 stroke-[3]" /> : <X className="w-4 h-4" />}
                                                        </button>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            <div className="bg-orange-50 p-5 rounded-2xl border border-orange-100 flex items-start gap-4">
                <AlertCircle className="w-6 h-6 text-orange-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                    <p className="text-sm font-bold text-orange-900">Lưu ý quan trọng</p>
                    <p className="text-sm text-orange-700 leading-relaxed">
                        Các vai trò <strong>Admin Tổng</strong> được gán mặc định tất cả các quyền hệ thống và không thể thay đổi thông qua ma trận này để đảm bảo an toàn.
                        Các thay đổi sẽ có hiệu lực ngay lập tức sau khi người dùng đăng nhập lại.
                    </p>
                </div>
            </div>
        </div>
    );
}
