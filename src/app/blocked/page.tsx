import { ShieldAlert } from "lucide-react"

export default function BlockedPage() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
            <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 border border-red-100 text-center animate-in zoom-in-95 duration-500">
                <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                    <ShieldAlert className="w-10 h-10 text-red-600" />
                </div>
                <h1 className="text-2xl font-black text-slate-900 mb-2 uppercase tracking-tight">Truy cập bị chặn</h1>
                <p className="text-slate-600 mb-8 font-medium">
                    Địa chỉ IP của bạn đã bị tạm dừng truy cập vào hệ thống vì lý do bảo mật hoặc vi phạm quy định.
                </p>

                <div className="bg-slate-50 rounded-2xl p-4 mb-8 border border-slate-100 text-left">
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">Hướng dẫn:</p>
                    <ul className="text-sm text-slate-600 space-y-2 list-disc pl-4">
                        <li>Liên hệ Admin Tổng để được hỗ trợ.</li>
                        <li>Sử dụng mạng nội bộ được cấp quyền.</li>
                        <li>Kiểm tra lại tài khoản đăng nhập.</li>
                    </ul>
                </div>
            </div>
        </div>
    )
}
