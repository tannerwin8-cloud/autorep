import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class VehicleDetailScreen extends StatelessWidget {
  final dynamic machine;
  const VehicleDetailScreen({super.key, required this.machine});

  @override
  Widget build(BuildContext context) {
    final status = machine['status'] ?? 'unknown';
    final isActive = status == 'active';
    final statusColor =
        isActive ? const Color(0xFF10B981) : const Color(0xFFEF4444);

    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      appBar: AppBar(
        title: Text(machine['code'] ?? 'Chi tiết xe'),
        backgroundColor: Colors.white,
        foregroundColor: const Color(0xFF111827),
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Header card
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF1D4ED8), Color(0xFF2563EB)],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Icon(Icons.directions_car_rounded,
                          color: Colors.white70, size: 40),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: statusColor.withOpacity(0.2),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                              color: statusColor.withOpacity(0.5)),
                        ),
                        child: Text(
                          status.toUpperCase(),
                          style: GoogleFonts.beVietnamPro(
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(
                    machine['name'] ?? 'Không có tên',
                    style: GoogleFonts.beVietnamPro(
                        color: Colors.white,
                        fontSize: 22,
                        fontWeight: FontWeight.bold),
                  ),
                  Text(
                    machine['model'] ?? '',
                    style: GoogleFonts.beVietnamPro(
                        color: Colors.white70, fontSize: 14),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Info cards
            _InfoRow('Mã thiết bị', machine['code'] ?? '---',
                Icons.qr_code_rounded),
            _InfoRow('Số giờ hiện tại',
                '${machine['current_hours'] ?? 0} Giờ', Icons.timer_rounded),
            _InfoRow('Loại thiết bị', machine['type'] ?? '---',
                Icons.category_rounded),
            _InfoRow('Dự án', machine['project_id']?.toString() ?? '---',
                Icons.home_rounded),
            _InfoRow(
                'Năm sản xuất',
                machine['manufacture_year']?.toString() ?? '---',
                Icons.calendar_today_rounded),
          ],
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  const _InfoRow(this.label, this.value, this.icon);

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.04),
            blurRadius: 8,
          )
        ],
      ),
      child: Row(
        children: [
          Icon(icon, size: 20, color: const Color(0xFF3B82F6)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: GoogleFonts.beVietnamPro(
                        fontSize: 12, color: const Color(0xFF6B7280))),
                Text(value,
                    style: GoogleFonts.beVietnamPro(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF111827))),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
