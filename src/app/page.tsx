import { Metadata } from "next"
import { DashboardContent } from "@/components/dashboard/DashboardContent"
import { DashboardService, LogService } from "@/services"
import { logger } from "@/lib/logger"

export const metadata: Metadata = {
  title: "Trang Chủ",
  description: "Quản Lý Xe",
}

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  // OPTIMIZED: Fetch everything in one pass to minimize Quota usage
  const [dashboardResult, recentLogsResult] = await Promise.all([
    DashboardService.getCombinedData(),
    LogService.getRecent(5)
  ]);

  if (dashboardResult.error || recentLogsResult.error) {
    logger.error('Dashboard partial data failure', {
      dashError: dashboardResult.error,
      logsError: recentLogsResult.error
    });
  }

  const dash = (dashboardResult.data as any) || { 
    global_summary: null, 
    projects: [], 
    reported_list: [], 
    unreported_list: [],
    raw_projects: []
  };

  return (
    <DashboardContent
      summaries={dash.projects || []}
      globalSummary={dash.global_summary || null}
      todayStats={dash.projects || []}
      recentLogs={recentLogsResult.data || []}
      projects={dash.raw_projects || []}
      reportedMachines={dash.reported_list || []}
      unreportedMachines={dash.unreported_list || []}
    />
  )
}
