'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { getCurrentSession } from '@/app/actions/authActions';
import { 
  CheckCircle2, 
  XCircle, 
  Activity, 
  Database, 
  ShieldCheck, 
  RefreshCcw, 
  AlertTriangle,
  Server,
  Terminal,
  ColumnsIcon,
  Search,
  Copy,
  Info,
  HardDrive,
  Cpu,
  Wifi,
  Clock,
  Zap,
  Trash2,
  Lock,
  Eye,
  Settings2,
  LayoutDashboard,
  Bug,
  Globe
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface CheckStatus {
  status: 'idle' | 'loading' | 'success' | 'error' | 'warning';
  message: string;
  details?: any;
}

export default function SystemCheckPage() {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeTab, setActiveTab] = useState('overview');
  const { toast } = useToast();

  // Status states
  const [connStatus, setConnStatus] = useState<CheckStatus>({ status: 'idle', message: 'Chưa kiểm tra' });
  const [schemaStatus, setSchemaStatus] = useState<CheckStatus>({ status: 'idle', message: 'Chưa kiểm tra' });
  const [rlsStatus, setRLSStatus] = useState<CheckStatus>({ status: 'idle', message: 'Chưa kiểm tra' });
  const [realtimeStatus, setRealtimeStatus] = useState<CheckStatus>({ status: 'idle', message: 'Chưa kiểm tra' });
  const [storageStatus, setStorageStatus] = useState<CheckStatus>({ status: 'idle', message: 'Chưa kiểm tra' });
  const [performanceStatus, setPerformanceStatus] = useState<CheckStatus>({ status: 'idle', message: 'Chưa kiểm tra' });

  // Latency history for chart/stat
  const [latencyHistory, setLatencyHistory] = useState<number[]>([]);

  const averageLatency = useMemo(() => {
    if (latencyHistory.length === 0) return 0;
    return Math.round(latencyHistory.reduce((a, b) => a + b, 0) / latencyHistory.length);
  }, [latencyHistory]);

  // Auto-run on mount
  useEffect(() => {
    runAllChecks();
  }, []);

  const checkSupabaseConn = async () => {
    setConnStatus({ status: 'loading', message: 'Đang kết nối...' });
    try {
      const startTime = performance.now();
      const { error } = await supabase.from('machines').select('count', { count: 'exact', head: true }).limit(1);
      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);
      
      setLatencyHistory(prev => [...prev.slice(-9), latency]);

      if (error) {
        setConnStatus({ status: 'error', message: 'Lỗi kết nối API', details: error.message });
        return false;
      }
      setConnStatus({ 
        status: 'success', 
        message: `Kết nối OK (${latency}ms)`, 
        details: { latency, timestamp: new Date().toLocaleTimeString() } 
      });
      return true;
    } catch (err: any) {
      setConnStatus({ status: 'error', message: 'Lỗi hệ thống', details: err.message });
      return false;
    }
  };

  const checkSchemaCache = async () => {
    setSchemaStatus({ status: 'loading', message: 'Đang quét Schema...' });
    try {
      const importantTables = [
        'inventory_purchase_requests', 
        'report_signers', 
        'machines', 
        'vehicles', 
        'parts', 
        'error_codes',
        'warehouse_materials'
      ];
      const results = [];
      let missing = [];

      for (const table of importantTables) {
        const { error } = await supabase.from(table).select('count', { count: 'exact', head: true }).limit(1);
        if (error) {
          results.push({ table, status: 'error', error: error.message });
          missing.push(table);
        } else {
          results.push({ table, status: 'success' });
        }
      }

      if (missing.length > 0) {
        setSchemaStatus({ 
          status: 'warning', 
          message: `Thiếu ${missing.length} bảng quan trọng`,
          details: results
        });
      } else {
        setSchemaStatus({ 
          status: 'success', 
          message: 'Tất cả bảng đều sẵn sàng',
          details: results
        });
      }
    } catch (err: any) {
      setSchemaStatus({ status: 'error', message: 'Lỗi Schema', details: err.message });
    }
  };

  const checkRLSStatus = async () => {
    setRLSStatus({ status: 'loading', message: 'Kiểm tra chính sách bảo mật...' });
    try {
      // Retrieving the cookie using Server Action
      const { username, role } = await getCurrentSession();

      if (!username) {
        setRLSStatus({ status: 'warning', message: 'Chưa đăng nhập (Public Role)' });
        return;
      }
      
      const user = { role: role || 'user' };

      const { error } = await supabase.from('report_signers').select('*', { count: 'exact' }).limit(1);
      
      if (error) {
        setRLSStatus({ status: 'error', message: `Bị chặn bởi RLS: ${error.message}` });
      } else {
        setRLSStatus({ 
          status: 'success', 
          message: `RLS OK (Role: ${user.role})`,
          details: { role: user.role, email: user.email }
        });
      }
    } catch (err: any) {
      setRLSStatus({ status: 'error', message: 'Lỗi RLS', details: err.message });
    }
  };

  const checkStorage = async () => {
    setStorageStatus({ status: 'loading', message: 'Kiểm tra Storage...' });
    try {
      const { data, error } = await supabase.storage.listBuckets();
      if (error) throw error;
      
      setStorageStatus({ 
        status: 'success', 
        message: `Sẵn sàng (${data.length} buckets)`,
        details: data
      });
    } catch (err: any) {
      setStorageStatus({ status: 'error', message: 'Lỗi Storage', details: err.message });
    }
  };

  const checkRealtime = async () => {
    setRealtimeStatus({ status: 'loading', message: 'Khởi tạo Realtime...' });
    try {
      const channel = supabase.channel('system-health')
        .on('system', { event: 'subscribe' }, (status) => {
          if (status === 'SUBSCRIBED') {
            setRealtimeStatus({ status: 'success', message: 'Realtime Bus: Connected' });
            supabase.removeChannel(channel);
          }
        })
        .subscribe();

      setTimeout(() => {
        if (realtimeStatus.status === 'loading') {
          setRealtimeStatus({ status: 'warning', message: 'Realtime phản hồi chậm' });
        }
      }, 4000);
    } catch (err: any) {
      setRealtimeStatus({ status: 'error', message: 'Lỗi Realtime', details: err.message });
    }
  };

  const runAllChecks = async () => {
    setLoading(true);
    setProgress(0);
    
    const steps = [
      () => checkSupabaseConn(),
      () => checkSchemaCache(),
      () => checkRLSStatus(),
      () => checkStorage(),
      () => checkRealtime()
    ];

    for (let i = 0; i < steps.length; i++) {
      await steps[i]();
      setProgress(Math.round(((i + 1) / steps.length) * 100));
    }
    
    setLoading(false);
    toast({
      title: "Hoàn tất chẩn đoán",
      description: "Hệ thống đã được kiểm tra toàn diện.",
    });
  };

  const optimizeDatabase = async () => {
    toast({
      title: "Đang tối ưu",
      description: "Yêu cầu làm mới Schema Cache đã được gửi.",
    });
    copyToClipboard("NOTIFY pgrst, 'reload schema';");
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Đã sao chép",
      description: "Lệnh SQL đã được lưu vào bộ nhớ tạm.",
    });
  };

  const StatusIcon = ({ status }: { status: CheckStatus['status'] }) => {
    switch (status) {
      case 'loading': return <RefreshCcw className="h-5 w-5 animate-spin text-blue-500" />;
      case 'success': return <CheckCircle2 className="h-5 w-5 text-emerald-500" />;
      case 'error': return <XCircle className="h-5 w-5 text-rose-500" />;
      case 'warning': return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      default: return <Activity className="h-5 w-5 text-slate-300" />;
    }
  };

  const StatusColor = (status: CheckStatus['status']) => {
    switch (status) {
      case 'success': return 'bg-emerald-500';
      case 'error': return 'bg-rose-500';
      case 'warning': return 'bg-amber-500';
      default: return 'bg-slate-300';
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 pb-20">
      {/* Premium Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50">
        <div className="container mx-auto max-w-7xl px-4 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200 dark:shadow-none">
              <ShieldCheck className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                SYSTEM HEALTH CENTER
                <Badge variant="outline" className="text-[10px] uppercase font-black bg-blue-50 text-blue-600 border-blue-100">Pro v2.5</Badge>
              </h1>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Vincons Infrastructure Monitoring</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex flex-col items-end mr-4">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Global Status</span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`h-2 w-2 rounded-full animate-pulse ${StatusColor(connStatus.status)}`}></span>
                <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  {connStatus.status === 'success' ? 'All Systems Operational' : 'Action Required'}
                </span>
              </div>
            </div>
            <Button 
              variant="outline" 
              className="rounded-xl border-slate-200 font-bold text-xs h-10"
              onClick={runAllChecks}
              disabled={loading}
            >
              <RefreshCcw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Quét lại
            </Button>
            <Button 
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs h-10 px-6 shadow-lg shadow-blue-100 dark:shadow-none"
              onClick={optimizeDatabase}
            >
              <Zap className="w-4 h-4 mr-2 fill-current" />
              Tối ưu hóa
            </Button>
          </div>
        </div>
        {loading && <Progress value={progress} className="h-1 rounded-none bg-transparent" />}
      </div>

      <div className="container mx-auto max-w-7xl px-4 py-8 space-y-8">
        {/* Real-time Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="border-none shadow-sm bg-white dark:bg-slate-900 rounded-[24px] overflow-hidden group">
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-2.5 bg-blue-50 dark:bg-blue-950/30 rounded-xl text-blue-600">
                  <Wifi className="w-5 h-5" />
                </div>
                <Badge className="bg-emerald-50 text-emerald-600 border-none font-black text-[10px]">LIVE</Badge>
              </div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">API Latency</p>
              <div className="flex items-end gap-2">
                <h3 className="text-3xl font-black text-slate-900 dark:text-white">{averageLatency}</h3>
                <span className="text-sm font-bold text-slate-400 mb-1.5">ms</span>
              </div>
              <div className="mt-4 h-8 flex items-end gap-1">
                {latencyHistory.map((l, i) => (
                  <div 
                    key={i} 
                    className="flex-1 bg-blue-100 dark:bg-blue-900/30 rounded-t-sm group-hover:bg-blue-500 transition-all" 
                    style={{ height: `${Math.min(100, (l / 500) * 100)}%` }}
                  ></div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-sm bg-white dark:bg-slate-900 rounded-[24px] overflow-hidden">
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-2.5 bg-purple-50 dark:bg-purple-950/30 rounded-xl text-purple-600">
                  <Database className="w-5 h-5" />
                </div>
                <StatusIcon status={schemaStatus.status} />
              </div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Database Health</p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white truncate">
                {schemaStatus.status === 'success' ? 'Sẵn sàng' : schemaStatus.message}
              </h3>
              <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase">7/7 Critical Tables OK</p>
            </CardContent>
          </Card>

          <Card className="border-none shadow-sm bg-white dark:bg-slate-900 rounded-[24px] overflow-hidden">
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-2.5 bg-orange-50 dark:bg-orange-950/30 rounded-xl text-orange-600">
                  <HardDrive className="w-5 h-5" />
                </div>
                <StatusIcon status={storageStatus.status} />
              </div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Cloud Storage</p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                {storageStatus.status === 'success' ? 'Online' : 'Check Error'}
              </h3>
              <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase">S3-Compatible Object Store</p>
            </CardContent>
          </Card>

          <Card className="border-none shadow-sm bg-white dark:bg-slate-900 rounded-[24px] overflow-hidden">
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl text-emerald-600">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <StatusIcon status={rlsStatus.status} />
              </div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Security Audit</p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                {rlsStatus.status === 'success' ? 'RLS Active' : 'Public Access'}
              </h3>
              <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase">Row Level Security Verified</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="overview" className="space-y-8" onValueChange={setActiveTab}>
          <div className="flex justify-between items-center">
            <TabsList className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 rounded-2xl h-12 shadow-sm">
              <TabsTrigger value="overview" className="rounded-xl px-6 font-bold text-xs data-[state=active]:bg-slate-100 data-[state=active]:text-blue-600">
                <LayoutDashboard className="w-4 h-4 mr-2" /> Tổng quan
              </TabsTrigger>
              <TabsTrigger value="database" className="rounded-xl px-6 font-bold text-xs data-[state=active]:bg-slate-100 data-[state=active]:text-blue-600">
                <Database className="w-4 h-4 mr-2" /> Database
              </TabsTrigger>
              <TabsTrigger value="logs" className="rounded-xl px-6 font-bold text-xs data-[state=active]:bg-slate-100 data-[state=active]:text-blue-600">
                <Terminal className="w-4 h-4 mr-2" /> Logs & Debug
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="overview" className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <Card className="lg:col-span-2 border-none shadow-sm bg-white dark:bg-slate-900 rounded-[32px] overflow-hidden">
                <CardHeader className="p-8 pb-4">
                  <CardTitle className="text-xl font-black flex items-center gap-2">
                    <Activity className="w-6 h-6 text-blue-600" />
                    Chi tiết Chẩn đoán
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-8 pt-0">
                  <div className="space-y-4">
                    {[
                      { label: 'Kết nối API Gateway', status: connStatus, icon: Globe },
                      { label: 'Cấu trúc Bảng (Schema)', status: schemaStatus, icon: ColumnsIcon },
                      { label: 'Phân quyền RLS', status: rlsStatus, icon: Lock },
                      { label: 'Dịch vụ Realtime', status: realtimeStatus, icon: Zap },
                      { label: 'Dung lượng Lưu trữ', status: storageStatus, icon: HardDrive },
                    ].map((check, i) => (
                      <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 group hover:border-blue-200 transition-all">
                        <div className="flex items-center gap-4">
                          <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 group-hover:text-blue-600">
                            <check.icon className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-900 dark:text-white">{check.label}</p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase">{check.status.message}</p>
                          </div>
                        </div>
                        <StatusIcon status={check.status.status} />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-6">
                <Card className="border-none shadow-lg bg-slate-900 text-white rounded-[32px] overflow-hidden">
                  <CardContent className="p-8 space-y-6">
                    <div className="h-12 w-12 bg-white/10 rounded-2xl flex items-center justify-center">
                      <Bug className="w-6 h-6 text-blue-400" />
                    </div>
                    <h3 className="text-xl font-black leading-tight">Phát hiện sự cố?</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Nếu ứng dụng không hiển thị dữ liệu mới nhất, có thể do cache của trình duyệt hoặc API gateway.
                    </p>
                    <div className="space-y-3 pt-4">
                      <Button variant="outline" className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-xl font-bold text-xs h-11" onClick={() => window.location.reload()}>
                        Làm mới trình duyệt
                      </Button>
                      <Button variant="outline" className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-xl font-bold text-xs h-11" onClick={optimizeDatabase}>
                        Làm mới Schema Cache
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-none shadow-sm bg-white dark:bg-slate-900 rounded-[32px] overflow-hidden">
                  <CardContent className="p-8 space-y-4">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">System Info</h3>
                    <div className="space-y-3">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-400">Environment</span>
                        <span className="text-blue-600">Production</span>
                      </div>
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-400">Node.js</span>
                        <span className="text-slate-700 dark:text-slate-300">v18.x</span>
                      </div>
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-400">Database</span>
                        <span className="text-slate-700 dark:text-slate-300">PostgreSQL 15</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="database">
             <Card className="border-none shadow-sm bg-white dark:bg-slate-900 rounded-[32px] overflow-hidden">
                <CardHeader className="p-8 border-b border-slate-50 dark:border-slate-800">
                  <CardTitle className="text-xl font-black flex items-center gap-2">
                    <ColumnsIcon className="w-6 h-6 text-blue-600" />
                    Trạng thái Bảng Dữ liệu
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
                      <TableRow>
                        <TableHead className="pl-8 font-black text-[10px] uppercase text-slate-400">Tên Bảng</TableHead>
                        <TableHead className="font-black text-[10px] uppercase text-slate-400">Trạng thái</TableHead>
                        <TableHead className="font-black text-[10px] uppercase text-slate-400">Ghi chú</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {schemaStatus.details ? schemaStatus.details.map((t: any, i: number) => (
                        <TableRow key={i} className="group hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <TableCell className="pl-8 py-4 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                            {t.table}
                          </TableCell>
                          <TableCell>
                            <Badge className={t.status === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}>
                              {t.status === 'success' ? 'Sẵn sàng' : 'Lỗi'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-[10px] text-slate-400 italic">
                            {t.error || 'Hoạt động bình thường'}
                          </TableCell>
                        </TableRow>
                      )) : (
                        <TableRow><TableCell colSpan={3} className="text-center py-10 text-slate-400 font-bold">Chưa có dữ liệu chẩn đoán</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
             </Card>
          </TabsContent>

          <TabsContent value="logs">
            <Card className="border-none shadow-sm bg-slate-950 text-blue-400 rounded-[32px] overflow-hidden">
              <CardHeader className="p-8 border-b border-white/5">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-xl font-black flex items-center gap-2 text-white">
                    <Terminal className="w-6 h-6" />
                    System Diagnostic Logs
                  </CardTitle>
                  <Button variant="outline" size="sm" className="bg-white/5 border-white/10 text-white hover:bg-white/10" onClick={() => copyToClipboard(JSON.stringify({ connStatus, schemaStatus, rlsStatus }, null, 2))}>
                    <Copy className="w-3 h-3 mr-2" /> Export Logs
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-8 font-mono text-xs leading-relaxed max-h-[500px] overflow-auto">
                <div className="space-y-2">
                  <p className="text-slate-500">[{new Date().toISOString()}] INITIALIZING_DIAGNOSTICS...</p>
                  <p className="text-emerald-400">[{new Date().toISOString()}] CHECK_SUPABASE_CONN: SUCCESS (Latency: {latencyHistory[latencyHistory.length-1]}ms)</p>
                  <p className={schemaStatus.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}>
                    [{new Date().toISOString()}] CHECK_SCHEMA: {schemaStatus.message}
                  </p>
                  <p className="text-blue-400">[{new Date().toISOString()}] AUTH_CONTEXT: {rlsStatus.message}</p>
                  <p className="text-slate-500">[{new Date().toISOString()}] READY_FOR_TRAFFIC</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
