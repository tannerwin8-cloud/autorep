import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import '../../providers/project_provider.dart';
import '../../services/firebase_service.dart';
import 'vehicle_detail_screen.dart';

class VehicleListScreen extends StatefulWidget {
  const VehicleListScreen({super.key});

  @override
  State<VehicleListScreen> createState() => _VehicleListScreenState();
}

class _VehicleListScreenState extends State<VehicleListScreen> {
  List<dynamic> _machines = [];
  bool _loading = true;
  bool _refreshing = false;

  @override
  void initState() {
    super.initState();
    _fetchMachines();
  }

  Future<void> _fetchMachines() async {
    try {
      // Thay thế gọi API cũ bằng lấy từ Firestore
      final data = await FirebaseService.getMachines();
      
      final projectId = context.read<ProjectProvider>().selectedProject?.id;
      setState(() {
        _machines = projectId != null
            ? data.where((m) => m['project_id'] == projectId).toList()
            : data;
        _loading = false;
        _refreshing = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _refreshing = false;
        });
      }
    }
  }

  String _searchQuery = '';

  @override
  Widget build(BuildContext context) {
    final project = context.watch<ProjectProvider>();
    
    // Filter by project and search query
    final filtered = _machines.where((m) {
      final code = (m['code'] ?? '').toString().toLowerCase();
      final name = (m['name'] ?? '').toString().toLowerCase();
      final model = (m['model'] ?? '').toString().toLowerCase();
      final query = _searchQuery.toLowerCase();
      return code.contains(query) || name.contains(query) || model.contains(query);
    }).toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F9),
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Xe & Máy',
              style: GoogleFonts.beVietnamPro(
                fontWeight: FontWeight.w900,
                fontSize: 20,
                letterSpacing: -0.5,
              ),
            ),
            Text(
              project.selectedProject != null
                  ? 'Dự án: ${project.selectedProject!.name}'
                  : 'Tất cả dự án hoạt động',
              style: GoogleFonts.beVietnamPro(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: const Color(0xFF123788),
              ),
            ),
          ],
        ),
        backgroundColor: Colors.white,
        centerTitle: false,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(60),
          child: Container(
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
            child: Container(
              decoration: BoxDecoration(
                color: const Color(0xFFF3F4F6),
                borderRadius: BorderRadius.circular(14),
              ),
              child: TextField(
                onChanged: (val) => setState(() => _searchQuery = val),
                style: GoogleFonts.beVietnamPro(fontSize: 14),
                decoration: InputDecoration(
                  hintText: 'Tìm kiếm mã xe, tên xe, model...',
                  hintStyle: GoogleFonts.beVietnamPro(color: const Color(0xFF9CA3AF), fontSize: 13),
                  prefixIcon: const Icon(Icons.search_rounded, color: Color(0xFF6B7280), size: 20),
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 12),
                  filled: false,
                ),
              ),
            ),
          ),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          setState(() => _refreshing = true);
          await _fetchMachines();
        },
        color: const Color(0xFF123788),
        child: _loading
            ? const Center(
                child: CircularProgressIndicator(color: Color(0xFF123788)))
            : filtered.isEmpty
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.airport_shuttle_outlined, size: 48, color: Color(0xFF9CA3AF)),
                        const SizedBox(height: 12),
                        Text(
                          'Không tìm thấy thiết bị nào.',
                          style: GoogleFonts.beVietnamPro(color: const Color(0xFF6B7280), fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: filtered.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (_, i) =>
                        _VehicleCard(machine: filtered[i]),
                  ),
      ),
    );
  }
}

class _VehicleCard extends StatelessWidget {
  final dynamic machine;
  const _VehicleCard({required this.machine});

  @override
  Widget build(BuildContext context) {
    final status = (machine['status'] ?? 'unknown').toString().toLowerCase();
    final isActive = status == 'active';
    final statusColor = isActive ? const Color(0xFF10B981) : const Color(0xFFEF4444);
    final statusBg = isActive ? const Color(0xFFECFDF5) : const Color(0xFFFEF2F2);
    final statusText = isActive ? 'HOẠT ĐỘNG' : 'BẢO DƯỠNG';

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.02),
            blurRadius: 8,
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
            MaterialPageRoute(
              builder: (_) => VehicleDetailScreen(machine: machine),
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0xFF123788).withOpacity(0.1),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        machine['code'] ?? '',
                        style: GoogleFonts.beVietnamPro(
                            color: const Color(0xFF123788),
                            fontSize: 13,
                            fontWeight: FontWeight.w900),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: statusBg,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: statusColor.withOpacity(0.2), width: 1),
                      ),
                      child: Text(
                        statusText,
                        style: GoogleFonts.beVietnamPro(
                            color: statusColor,
                            fontSize: 10,
                            fontWeight: FontWeight.w900,
                            letterSpacing: 0.5),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Text(
                  machine['name'] ?? 'Không có tên',
                  style: GoogleFonts.beVietnamPro(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: const Color(0xFF1F2937)),
                ),
                const SizedBox(height: 2),
                Text(
                  machine['model'] ?? 'Chưa cập nhật model',
                  style: GoogleFonts.beVietnamPro(
                      fontSize: 13, color: const Color(0xFF4B5563), fontWeight: FontWeight.w500),
                ),
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.hourglass_bottom_rounded,
                          size: 16, color: Color(0xFF64748B)),
                      const SizedBox(width: 8),
                      Text(
                        'Số giờ hoạt động hiện tại:',
                        style: GoogleFonts.beVietnamPro(
                            fontSize: 12,
                            color: const Color(0xFF64748B),
                            fontWeight: FontWeight.w500),
                      ),
                      const Spacer(),
                      Text(
                        '${machine['current_hours'] ?? 0}h',
                        style: GoogleFonts.beVietnamPro(
                            fontSize: 14,
                            fontWeight: FontWeight.w900,
                            color: const Color(0xFF1E293B)),
                      ),
                    ],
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
