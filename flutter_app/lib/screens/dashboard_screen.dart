import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/project_provider.dart';
import '../../services/api_service.dart';
import 'others/repairs_list_screen.dart';
import 'others/reports_screen.dart';
import 'vehicles/vehicle_list_screen.dart';
import 'others/daily_log_screen.dart';
import 'others/history_screen.dart';
import 'others/guides_screen.dart';
import 'others/fault_codes_screen.dart';
import 'others/ctms_sync_screen.dart';
import 'others/oem_screen.dart';
import 'others/training_screen.dart';
import 'others/library_screen.dart';
import 'settings_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  int _todayLogs = 0;
  int _criticalIssues = 0;
  bool _loading = true;
  bool _refreshing = false;

  @override
  void initState() {
    super.initState();
    _fetchStats();
  }

  Future<void> _fetchStats() async {
    try {
      final projectId = context.read<ProjectProvider>().selectedProject?.id;
      final data = await ApiService.get(
        '/api/dashboard/stats${projectId != null ? '?projectId=$projectId' : ''}',
      );
      setState(() {
        _todayLogs = data['todayLogs'] ?? 0;
        _criticalIssues = data['criticalIssues'] ?? 0;
      });
    } catch (_) {
    } finally {
      setState(() {
        _loading = false;
        _refreshing = false;
      });
    }
  }

  Future<void> _onRefresh() async {
    setState(() => _refreshing = true);
    await _fetchStats();
  }

  void _showProjectPicker(BuildContext context) {
    final projectProv = context.read<ProjectProvider>();
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => _ProjectPickerSheet(
          projectProv: projectProv,
          onSelect: () {
            setState(() {});
            _fetchStats();
          }),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final project = context.watch<ProjectProvider>();

    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _onRefresh,
          color: const Color(0xFF2563EB),
          child: CustomScrollView(
            slivers: [
              SliverToBoxAdapter(child: _buildHeader(context, auth, project)),
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                sliver: SliverList(
                  delegate: SliverChildListDelegate([
                    _buildStatsRow(),
                    const SizedBox(height: 24),
                    Text('Tiện ích quản trị',
                        style: GoogleFonts.beVietnamPro(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                          color: const Color(0xFF111827),
                        )),
                    const SizedBox(height: 16),
                    _buildMenuGrid(context),
                    const SizedBox(height: 40),
                  ]),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(
      BuildContext context, AuthProvider auth, ProjectProvider project) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF123788), Color(0xFF1D4ED8), Color(0xFF2563EB)],
        ),
        borderRadius: BorderRadius.only(
          bottomLeft: Radius.circular(28),
          bottomRight: Radius.circular(28),
        ),
      ),
      padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'VNCS REPAIR',
                    style: GoogleFonts.beVietnamPro(
                      fontSize: 11,
                      fontWeight: FontWeight.black,
                      color: Colors.white.withOpacity(0.6),
                      letterSpacing: 2.0,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Hệ thống Quản lý xe',
                    style: GoogleFonts.beVietnamPro(
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                      color: Colors.white,
                      letterSpacing: -0.5,
                    ),
                  ),
                ],
              ),
              GestureDetector(
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const SettingsScreen()),
                ),
                child: Container(
                  padding: const EdgeInsets.all(2),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white.withOpacity(0.2), width: 2),
                  ),
                  child: CircleAvatar(
                    radius: 18,
                    backgroundColor: Colors.white24,
                    child: Text(
                      auth.userInitials,
                      style: GoogleFonts.beVietnamPro(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          GestureDetector(
            onTap: () => _showProjectPicker(context),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: Colors.white.withOpacity(0.12),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: Colors.white.withOpacity(0.18),
                  width: 1,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.business_rounded,
                      size: 16, color: Colors.white70),
                  const SizedBox(width: 8),
                  Flexible(
                    child: Text(
                      project.selectedProject?.name ?? 'Chọn dự án hoạt động...',
                      style: GoogleFonts.beVietnamPro(
                        fontSize: 13,
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(width: 6),
                  const Icon(Icons.keyboard_arrow_down_rounded,
                      size: 16, color: Colors.white70),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatsRow() {
    return Transform.translate(
      offset: const Offset(0, -16),
      child: Row(
        children: [
          Expanded(
            child: _StatCard(
              label: 'Báo cáo hôm nay',
              value: _loading ? null : _todayLogs.toString(),
              color: const Color(0xFF10B981),
              icon: Icons.assignment_turned_in_rounded,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _StatCard(
              label: 'Cần đôn đốc',
              value: _loading ? null : _criticalIssues.toString(),
              color: const Color(0xFFEF4444),
              icon: Icons.crisis_alert_rounded,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMenuGrid(BuildContext context) {
    final items = [
      _MenuItem('PHIẾU SỬA CHỮA', Icons.build_circle_rounded, const Color(0xFF1E3A8A),
          const RepairsListScreen()),
      _MenuItem('BÁO CÁO TỔNG HỢP', Icons.analytics_rounded,
          const Color(0xFF10B981), const ReportsScreen()),
      _MenuItem('QUẢN LÝ XE & MÁY', Icons.local_shipping_rounded,
          const Color(0xFF3B82F6), const VehicleListScreen()),
      _MenuItem('NHẬT KÝ HOẠT ĐỘNG', Icons.history_edu_rounded,
          const Color(0xFF8B5CF6), const DailyLogScreen()),
      _MenuItem('LỊCH SỬ SỬA CHỮA', Icons.manage_history_rounded,
          const Color(0xFFF59E0B), const HistoryScreen()),
      _MenuItem('HD BẢO DƯỠNG', Icons.menu_book_rounded,
          const Color(0xFFEC4899), const GuidesScreen()),
      _MenuItem('TRA CỨU MÃ LỖI', Icons.bug_report_rounded,
          const Color(0xFFEF4444), const FaultCodesScreen()),
      _MenuItem('ĐỒNG BỘ GPS', Icons.sync_rounded,
          const Color(0xFF06B6D4), const CTMSSyncScreen()),
      _MenuItem('PHỤ TÙNG OEM', Icons.settings_suggest_rounded,
          const Color(0xFF14B8A6), const OEMScreen()),
      _MenuItem('ĐÀO TẠO & KHÓA HỌC', Icons.workspace_premium_rounded,
          const Color(0xFF6366F1), const TrainingScreen()),
      _MenuItem('THƯ VIỆN TÀI LIỆU', Icons.folder_shared_rounded,
          const Color(0xFF6B7280), const LibraryScreen()),
      _MenuItem('CÀI ĐẶT HỆ THỐNG', Icons.tune_rounded, const Color(0xFF4B5563),
          const SettingsScreen()),
    ];

    final colWidth = (MediaQuery.of(context).size.width - 44) / 2;

    return Wrap(
      spacing: 12,
      runSpacing: 12,
      children: items
          .map((item) => SizedBox(
                width: colWidth,
                child: _MenuCard(item: item),
              ))
          .toList(),
    );
  }
}

class _MenuItem {
  final String title;
  final IconData icon;
  final Color color;
  final Widget screen;
  const _MenuItem(this.title, this.icon, this.color, this.screen);
}

class _MenuCard extends StatelessWidget {
  final _MenuItem item;
  const _MenuCard({required this.item});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.03),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
        border: Border.all(color: const Color(0xFFEEF2F6), width: 1),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: () => Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => item.screen),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: 52,
                  height: 52,
                  decoration: BoxDecoration(
                    color: item.color.withOpacity(0.08),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(item.icon, color: item.color, size: 26),
                ),
                const SizedBox(height: 12),
                Text(
                  item.title,
                  textAlign: TextAlign.center,
                  style: GoogleFonts.beVietnamPro(
                    fontSize: 11,
                    fontWeight: FontWeight.w850,
                    color: const Color(0xFF1F2937),
                    letterSpacing: -0.2,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String label;
  final String? value;
  final Color color;
  final IconData icon;

  const _StatCard({
    required this.label,
    required this.value,
    required this.color,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.04),
            blurRadius: 12,
            offset: const Offset(0, 4),
          )
        ],
        border: Border.all(color: const Color(0xFFEEF2F6), width: 1),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                value == null
                    ? SizedBox(
                        width: 24,
                        height: 24,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: color,
                        ),
                      )
                    : Text(
                        value!,
                        style: GoogleFonts.beVietnamPro(
                          fontSize: 26,
                          fontWeight: FontWeight.w900,
                          color: const Color(0xFF111827),
                          letterSpacing: -1,
                        ),
                      ),
                const SizedBox(height: 4),
                Text(
                  label,
                  style: GoogleFonts.beVietnamPro(
                    fontSize: 12,
                    color: const Color(0xFF6B7280),
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, size: 20, color: color),
          ),
        ],
      ),
    );
  }
}

class _ProjectPickerSheet extends StatelessWidget {
  final ProjectProvider projectProv;
  final VoidCallback onSelect;
  const _ProjectPickerSheet(
      {required this.projectProv, required this.onSelect});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Chọn dự án',
                  style: GoogleFonts.beVietnamPro(
                      fontSize: 18, fontWeight: FontWeight.bold)),
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: Text('Đóng',
                    style: GoogleFonts.beVietnamPro(
                        color: const Color(0xFF3B82F6))),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ...projectProv.projects.map((p) => ListTile(
                title: Text(p.name, style: GoogleFonts.beVietnamPro()),
                trailing: projectProv.selectedProject?.id == p.id
                    ? const Icon(Icons.check_circle_rounded,
                        color: Color(0xFF3B82F6))
                    : null,
                onTap: () {
                  projectProv.selectProject(p);
                  Navigator.pop(context);
                  onSelect();
                },
              )),
          if (projectProv.projects.isEmpty)
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text('Không có dự án nào',
                  style: GoogleFonts.beVietnamPro(color: Colors.grey)),
            ),
        ],
      ),
    );
  }
}
