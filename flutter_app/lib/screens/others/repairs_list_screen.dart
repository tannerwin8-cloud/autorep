import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import '../../providers/project_provider.dart';
import '../../services/api_service.dart';
import 'package:intl/intl.dart';

class RepairsListScreen extends StatefulWidget {
  const RepairsListScreen({super.key});

  @override
  State<RepairsListScreen> createState() => _RepairsListScreenState();
}

class _RepairsListScreenState extends State<RepairsListScreen> {
  List<dynamic> _tickets = [];
  bool _loading = true;
  bool _refreshing = false;

  @override
  void initState() {
    super.initState();
    _fetchTickets();
  }

  Future<void> _fetchTickets() async {
    try {
      final projectId =
          context.read<ProjectProvider>().selectedProject?.id;
      final response = await ApiService.get(
        '/api/repairs${projectId != null ? '?projectId=$projectId' : ''}',
      );
      final data = response['data'] ?? response;
      setState(() {
        _tickets = (data as List).map((t) => {
              'id': t['id'],
              'ticket_number':
                  t['ticket_number'] ?? 'NH-${(t['id'] as String).substring(0, 4)}',
              'request_date': t['date'],
              'status': t['status'],
              'type': t['type'] ?? 'repair',
              'machine_code': t['machine_code'],
              'machine_name':
                  t['machines']?['name'] ?? 'Thiết bị',
            }).toList();
        _loading = false;
        _refreshing = false;
      });
    } catch (e) {
      setState(() {
        _loading = false;
        _refreshing = false;
      });
    }
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'completed':
        return const Color(0xFF10B981);
      case 'in_progress':
        return const Color(0xFF3B82F6);
      case 'pending':
        return const Color(0xFFFBBF24);
      case 'cancelled':
        return const Color(0xFFEF4444);
      default:
        return const Color(0xFF6B7280);
    }
  }

  String _statusLabel(String status) {
    switch (status) {
      case 'completed':
        return 'Hoàn thành';
      case 'in_progress':
        return 'Đang sửa';
      case 'pending':
        return 'Chờ duyệt';
      case 'cancelled':
        return 'Đã hủy';
      default:
        return status;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F9),
      appBar: AppBar(
        title: Text(
          'Phiếu sửa chữa',
          style: GoogleFonts.beVietnamPro(
            fontWeight: FontWeight.w900,
            fontSize: 20,
            letterSpacing: -0.5,
          ),
        ),
        backgroundColor: Colors.white,
        centerTitle: false,
        elevation: 0,
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {},
        backgroundColor: const Color(0xFF123788),
        elevation: 4,
        icon: const Icon(Icons.add_circle_outline_rounded, color: Colors.white),
        label: Text(
          'TẠO PHIẾU',
          style: GoogleFonts.beVietnamPro(
            fontWeight: FontWeight.w850,
            fontSize: 13,
            color: Colors.white,
            letterSpacing: 0.5,
          ),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          setState(() => _refreshing = true);
          await _fetchTickets();
        },
        color: const Color(0xFF123788),
        child: _loading
            ? const Center(
                child: CircularProgressIndicator(color: Color(0xFF123788)))
            : _tickets.isEmpty
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.build_circle_outlined, size: 48, color: Color(0xFF9CA3AF)),
                        const SizedBox(height: 12),
                        Text(
                          'Chưa có phiếu sửa chữa nào.',
                          style: GoogleFonts.beVietnamPro(color: const Color(0xFF6B7280), fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 80),
                    itemCount: _tickets.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (_, i) {
                      final t = _tickets[i];
                      final status = t['status'] ?? '';
                      final color = _statusColor(status);
                      
                      Color statusBg;
                      switch (status) {
                        case 'completed':
                          statusBg = const Color(0xFFECFDF5);
                          break;
                        case 'in_progress':
                          statusBg = const Color(0xFFEFF6FF);
                          break;
                        case 'pending':
                          statusBg = const Color(0xFFFFFBEB);
                          break;
                        case 'cancelled':
                          statusBg = const Color(0xFFFEF2F2);
                          break;
                        default:
                          statusBg = const Color(0xFFF3F4F6);
                      }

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
                            onTap: () {},
                            child: Padding(
                              padding: const EdgeInsets.all(16),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        t['ticket_number'] ?? 'NH-XXXX',
                                        style: GoogleFonts.beVietnamPro(
                                            fontSize: 15,
                                            fontWeight: FontWeight.w900,
                                            color: const Color(0xFF1E293B),
                                            letterSpacing: -0.2),
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 10, vertical: 5),
                                        decoration: BoxDecoration(
                                          color: statusBg,
                                          borderRadius: BorderRadius.circular(20),
                                          border: Border.all(color: color.withOpacity(0.2), width: 1),
                                        ),
                                        child: Text(
                                          _statusLabel(status),
                                          style: GoogleFonts.beVietnamPro(
                                            color: color,
                                            fontSize: 11,
                                            fontWeight: FontWeight.w900,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 12),
                                  Row(
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.all(6),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF123788).withOpacity(0.06),
                                          borderRadius: BorderRadius.circular(8),
                                        ),
                                        child: const Icon(
                                            Icons.local_shipping_rounded,
                                            size: 16,
                                            color: Color(0xFF123788)),
                                      ),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Text(
                                          '${t['machine_code'] ?? ''} - ${t['machine_name'] ?? ''}',
                                          style: GoogleFonts.beVietnamPro(
                                              fontSize: 14,
                                              color: const Color(0xFF1E293B),
                                              fontWeight: FontWeight.w750),
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      const Icon(
                                        Icons.build_circle_outlined,
                                        size: 16,
                                        color: Color(0xFF64748B),
                                      ),
                                      const SizedBox(width: 8),
                                      Text(
                                        'Loại yêu cầu: ${t['type'] == 'repair' ? 'Sửa chữa' : 'Bảo dưỡng'}',
                                        style: GoogleFonts.beVietnamPro(
                                            fontSize: 13,
                                            color: const Color(0xFF64748B),
                                            fontWeight: FontWeight.w500),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 12),
                                  const Divider(color: Color(0xFFF1F5F9), height: 1),
                                  const SizedBox(height: 10),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Row(
                                        children: [
                                          const Icon(
                                            Icons.calendar_today_rounded,
                                            size: 14,
                                            color: Color(0xFF94A3B8),
                                          ),
                                          const SizedBox(width: 6),
                                          Text(
                                            t['request_date'] != null
                                                ? DateFormat('dd/MM/yyyy').format(DateTime.parse(t['request_date']))
                                                : '---',
                                            style: GoogleFonts.beVietnamPro(
                                                fontSize: 12,
                                                color: const Color(0xFF94A3B8),
                                                fontWeight: FontWeight.w600),
                                          ),
                                        ],
                                      ),
                                      Text(
                                        'Xem chi tiết →',
                                        style: GoogleFonts.beVietnamPro(
                                            fontSize: 12,
                                            color: const Color(0xFF123788),
                                            fontWeight: FontWeight.w800),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      );
                    },
                  ),
      ),
    );
  }
}
