import PartsManager from '@/components/settings/PartsManager'

export default function PartsPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Quản lý Vật tư & Kho</h1>
                <p className="text-slate-500 mt-2">Danh sách vật tư, phụ tùng và theo dõi tồn kho.</p>
            </div>
            <PartsManager />
        </div>
    )
}
