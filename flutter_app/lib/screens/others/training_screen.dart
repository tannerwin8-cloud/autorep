import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class TrainingScreen extends StatelessWidget {
  const TrainingScreen({super.key});

  static const List<Map<String, dynamic>> _courses = [
    {
      'title': 'Vận hành Máy xúc Sany SY215',
      'desc': 'Kỹ thuật vận hành an toàn và hiệu quả',
      'duration': '4 giờ',
      'icon': Icons.play_circle_rounded,
      'color': Color(0xFF6366F1),
      'progress': 0.75,
    },
    {
      'title': 'Bảo dưỡng định kỳ cơ bản',
      'desc': 'Quy trình kiểm tra và bảo dưỡng thiết bị',
      'duration': '2 giờ',
      'icon': Icons.build_circle_rounded,
      'color': Color(0xFF10B981),
      'progress': 0.4,
    },
    {
      'title': 'An toàn lao động công trường',
      'desc': 'Quy định an toàn bắt buộc',
      'duration': '1.5 giờ',
      'icon': Icons.safety_check_rounded,
      'color': Color(0xFFF59E0B),
      'progress': 1.0,
    },
    {
      'title': 'Đọc hiểu mã lỗi ECU',
      'desc': 'Phân tích và xử lý mã lỗi điện tử',
      'duration': '3 giờ',
      'icon': Icons.electrical_services_rounded,
      'color': Color(0xFFEF4444),
      'progress': 0.0,
    },
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      appBar: AppBar(
        title: Text('Đào tạo & Khóa học',
            style: GoogleFonts.beVietnamPro(fontWeight: FontWeight.bold)),
        backgroundColor: Colors.white,
        elevation: 0,
      ),
      body: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _courses.length,
        itemBuilder: (_, i) {
          final c = _courses[i];
          final progress = c['progress'] as double;
          return Container(
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              boxShadow: [
                BoxShadow(
                    color: Colors.black.withOpacity(0.06), blurRadius: 8)
              ],
            ),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: (c['color'] as Color).withOpacity(0.12),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Icon(c['icon'] as IconData,
                            color: c['color'] as Color, size: 24),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(c['title'] as String,
                                style: GoogleFonts.beVietnamPro(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 15)),
                            Text(c['desc'] as String,
                                style: GoogleFonts.beVietnamPro(
                                    fontSize: 12,
                                    color: const Color(0xFF6B7280))),
                          ],
                        ),
                      ),
                      Text(c['duration'] as String,
                          style: GoogleFonts.beVietnamPro(
                              fontSize: 12, color: Colors.grey)),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(4),
                          child: LinearProgressIndicator(
                            value: progress,
                            backgroundColor: Colors.grey.shade200,
                            valueColor: AlwaysStoppedAnimation(
                                c['color'] as Color),
                            minHeight: 6,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Text('${(progress * 100).toInt()}%',
                          style: GoogleFonts.beVietnamPro(
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: c['color'] as Color)),
                    ],
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () {},
                      style: ElevatedButton.styleFrom(
                        backgroundColor: progress == 1.0
                            ? Colors.grey.shade200
                            : c['color'] as Color,
                        foregroundColor: progress == 1.0
                            ? Colors.grey
                            : Colors.white,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10)),
                      ),
                      child: Text(
                        progress == 0.0
                            ? 'Bắt đầu học'
                            : progress == 1.0
                                ? 'Đã hoàn thành ✓'
                                : 'Tiếp tục học',
                        style: GoogleFonts.beVietnamPro(
                            fontWeight: FontWeight.bold),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
