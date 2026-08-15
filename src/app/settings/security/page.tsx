import { Metadata } from "next"
import { createClient } from "@/utils/supabase/server"
import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { checkIsSuperAdmin } from "@/constants/roleDefinitions"
import { SecurityManager } from "@/components/settings/security/SecurityManager"
import { RoleMatrix } from "@/components/settings/security/RoleMatrix"
import { Badge } from "@/components/ui/badge"
import { ShieldAlert, ShieldCheck, Lock, Activity, Users, Key, History, Smartphone, Globe, AlertTriangle } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export const metadata: Metadata = {
    title: "Trung tâm Bảo mật | Vincons Settings",
    description: "Quản lý mật khẩu, phiên đăng nhập và phân quyền hệ thống.",
}

export const dynamic = 'force-dynamic'

export default async function SecurityPage() {
    const supabase = await createClient()

    // 1. Verify Authentication
    const cookieStore = await cookies()
    const username = cookieStore.get('vincons_username')?.value
    if (!username) redirect('/login')

    // 2. Fetch requester profile
    const { data: dbUser } = await supabase
        .from('users')
        .select('*')
        .eq('username', username)
        .single()

    if (!dbUser) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 text-center px-4">
                <div className="p-6 bg-red-50 rounded-full">
                    <ShieldAlert className="w-16 h-16 text-red-600" />
                </div>
                <h2 className="text-2xl font-black text-slate-900">Không tìm thấy hồ sơ người dùng</h2>
                <p className="text-slate-500 max-w-md font-medium leading-relaxed">
                    Bạn đã đăng nhập nhưng tài khoản này chưa được khởi tạo trong cơ sở dữ liệu Vincons. 
                    Vui lòng liên hệ Admin Tổng để kích hoạt tài khoản.
                </p>
                <Button asChild className="rounded-xl h-12 px-8 font-bold bg-slate-900">
                    <a href="/dashboard">Quay về Dashboard</a>
                </Button>
            </div>
        )
    }

    const isSuperAdmin = checkIsSuperAdmin(dbUser.role, dbUser.username)

    // 3. If Super Admin, fetch sensitive security data
    let loginActivities: any[] = []
    let blockedIps: any[] = []

    if (isSuperAdmin) {
        const [actRes, blkRes] = await Promise.all([
            supabase
                .from('login_activities')
                .select('*, users(name, username, role)')
                .order('last_active_at', { ascending: false })
                .limit(50),
            supabase
                .from('blocked_ips')
                .select('*, users!blocked_by(name)')
                .order('blocked_at', { ascending: false })
        ])
        
        loginActivities = actRes.data || []
        blockedIps = blkRes.data || []
    }

    return (
        <div className="min-h-screen pb-20 space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-1000">
            {/* Premium Glass Header */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl sticky top-0 z-40 -mx-4 px-4 py-6 border-b border-slate-100 dark:border-slate-800">
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div className="flex items-center gap-5">
                        <div className="w-16 h-16 bg-blue-600 rounded-[2rem] flex items-center justify-center shadow-2xl shadow-blue-500/30">
                            <ShieldCheck className="w-9 h-9 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">Trung tâm Bảo mật</h1>
                            <div className="flex items-center gap-2 mt-1">
                                <Badge className="bg-blue-50 text-blue-600 border-none font-black text-[9px] px-2 h-5 uppercase tracking-widest">Vincons CyberShield v3.0</Badge>
                                <span className="text-slate-400 text-xs font-bold flex items-center gap-1.5 leading-none">
                                    <Globe className="w-3 h-3" /> Bảo vệ dữ liệu hạ tầng thời gian thực.
                                </span>
                            </div>
                        </div>
                    </div>

                    {isSuperAdmin && (
                        <div className="flex items-center gap-6 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-3xl border border-slate-100 dark:border-slate-800">
                            <div className="flex flex-col items-center px-4 border-r border-slate-200 dark:border-slate-700">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Hệ thống</span>
                                <span className="text-xs font-black text-emerald-600 flex items-center gap-1.5 leading-none">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div> Ổn định
                                </span>
                            </div>
                            <div className="flex flex-col items-center px-4">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Giám sát</span>
                                <span className="text-xs font-black text-blue-600 flex items-center gap-1.5 leading-none uppercase">
                                    Master Admin
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="max-w-7xl mx-auto space-y-12">
                <Tabs defaultValue="personal" className="w-full">
                    <TabsList className="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl h-14 mb-8">
                        <TabsTrigger value="personal" className="rounded-xl px-8 h-full gap-2 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:shadow-lg data-[state=active]:text-blue-600 transition-all">
                            <Key className="w-3.5 h-3.5" /> Bảo mật cá nhân
                        </TabsTrigger>
                        <TabsTrigger value="permissions" className="rounded-xl px-8 h-full gap-2 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:shadow-lg data-[state=active]:text-blue-600 transition-all">
                            <Users className="w-3.5 h-3.5" /> Phân quyền hệ thống
                        </TabsTrigger>
                        {isSuperAdmin && (
                            <TabsTrigger value="management" className="rounded-xl px-8 h-full gap-2 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:shadow-lg data-[state=active]:text-red-600 transition-all">
                                <ShieldAlert className="w-3.5 h-3.5" /> Quản trị Master
                            </TabsTrigger>
                        )}
                    </TabsList>

                    <TabsContent value="personal" className="space-y-8">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            <Card className="lg:col-span-2 border-none shadow-sm bg-white dark:bg-slate-900 rounded-[32px] overflow-hidden">
                                <CardHeader className="p-8 pb-4">
                                    <CardTitle className="text-xl font-black flex items-center gap-2">
                                        <Lock className="w-6 h-6 text-blue-600" />
                                        Thay đổi Mật khẩu
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-8 pt-0 space-y-6">
                                    <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-2xl border border-blue-100 dark:border-blue-800 flex gap-4">
                                        <AlertTriangle className="w-6 h-6 text-blue-600 shrink-0" />
                                        <p className="text-sm text-blue-800 dark:text-blue-200 font-medium leading-relaxed">
                                            Mật khẩu mạnh giúp bảo vệ tài khoản và dữ liệu dự án của bạn. Nên sử dụng ít nhất 8 ký tự bao gồm chữ cái, số và ký tự đặc biệt.
                                        </p>
                                    </div>
                                    <div className="space-y-4 max-w-md">
                                        <Button className="w-full bg-blue-600 hover:bg-blue-700 h-12 rounded-xl font-bold shadow-lg shadow-blue-200 dark:shadow-none">
                                            Yêu cầu đổi mật khẩu qua Email
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border-none shadow-sm bg-white dark:bg-slate-900 rounded-[32px] overflow-hidden">
                                <CardHeader className="p-8 pb-4">
                                    <CardTitle className="text-xl font-black flex items-center gap-2">
                                        <Smartphone className="w-6 h-6 text-purple-600" />
                                        Xác thực 2 lớp (2FA)
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-8 pt-0 space-y-6">
                                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                                        Thêm một lớp bảo mật bằng cách yêu cầu mã xác minh từ điện thoại mỗi khi đăng nhập.
                                    </p>
                                    <Badge variant="outline" className="bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 py-1.5 px-4 rounded-lg font-bold">Chưa kích hoạt</Badge>
                                    <Button variant="outline" className="w-full h-12 rounded-xl border-slate-200 font-bold hover:bg-slate-50">Thiết lập 2FA</Button>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    <TabsContent value="permissions" className="space-y-8">
                        <div className="space-y-6">
                            <div className="flex items-center gap-3 mb-2 px-2">
                                <div className="p-3 bg-blue-50 dark:bg-blue-900/30 rounded-2xl">
                                    <Users className="w-6 h-6 text-blue-600" />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Cấu trúc Vai trò & Phân quyền</h3>
                                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Chi tiết quyền hạn của từng cấp bậc trong hệ thống</p>
                                </div>
                            </div>
                            <RoleMatrix currentUser={dbUser} />
                        </div>
                    </TabsContent>

                    <TabsContent value="management" className="space-y-8">
                        {isSuperAdmin ? (
                            <div className="space-y-6">
                                <div className="flex items-center gap-3 mb-2 px-2">
                                    <div className="p-3 bg-red-50 dark:bg-red-900/30 rounded-2xl">
                                        <Activity className="w-6 h-6 text-red-600" />
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight text-red-600">Giám sát Toàn cục & IP Firewall</h3>
                                        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Quản lý phiên đăng nhập thời gian thực và danh sách chặn IP</p>
                                    </div>
                                </div>
                                <SecurityManager 
                                    initialActivities={loginActivities} 
                                    initialBlockedIps={blockedIps} 
                                    currentUser={dbUser}
                                />
                            </div>
                        ) : (
                            <div className="p-20 bg-slate-50 dark:bg-slate-900/50 rounded-[4rem] border-2 border-dashed border-slate-100 dark:border-slate-800 text-center relative overflow-hidden">
                                <Lock className="absolute -right-10 -bottom-10 w-64 h-64 text-slate-100 dark:text-slate-800 rotate-12" />
                                <ShieldAlert className="w-24 h-24 text-slate-200 dark:text-slate-700 mx-auto mb-8" />
                                <h3 className="text-slate-900 dark:text-white text-2xl font-black tracking-tight mb-3">Master Admin Only</h3>
                                <p className="text-slate-400 text-sm max-w-md mx-auto font-medium leading-relaxed">
                                    Khu vực này chứa các công cụ can thiệp sâu vào hạ tầng bảo mật. Bạn không có đủ quyền hạn để truy cập các tính năng quản trị cấp cao.
                                </p>
                            </div>
                        )}
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    )
}
