import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../services/api_service.dart';

class FaultCodesScreen extends StatefulWidget {
  const FaultCodesScreen({super.key});

  @override
  State<FaultCodesScreen> createState() => _FaultCodesScreenState();
}

class _FaultCodesScreenState extends State<FaultCodesScreen> {
  final _codeCtrl = TextEditingController();
  final _symptomsCtrl = TextEditingController();
  bool _loading = false;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _codeCtrl.dispose();
    _symptomsCtrl.dispose();
    super.dispose();
  }

  Future<void> _diagnose() async {
    if (_codeCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
            content: Text('Vui lòng nhập mã lỗi (ví dụ: E01, P0123)')),
      );
      return;
    }

    setState(() {
      _loading = true;
      _result = null;
    });
    try {
      final data = await ApiService.post('/api/ai/diagnose', {
        'errorCode': _codeCtrl.text.trim(),
        'symptoms': _symptomsCtrl.text,
      });
      setState(() => _result = data);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể kết nối AI: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      appBar: AppBar(
        title: Text('Tra cứu Mã lỗi AI',
            style: GoogleFonts.beVietnamPro(fontWeight: FontWeight.bold)),
        backgroundColor: Colors.white,
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            // Input card
            Container(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.05),
                    blurRadius: 8,
                    offset: const Offset(0, 2),
                  )
                ],
              ),
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Mã lỗi hệ thống',
                      style: GoogleFonts.beVietnamPro(
                          fontSize: 14,
                          fontWeight: FontWeight.bold,
                          color: const Color(0xFF374151))),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _codeCtrl,
                    style: GoogleFonts.beVietnamPro(
                        fontSize: 16, color: const Color(0xFF111827)),
                    decoration: InputDecoration(
                      hintText: 'Ví dụ: E05, P1234...',
                      hintStyle: GoogleFonts.beVietnamPro(
                          color: const Color(0xFF9CA3AF)),
                      filled: true,
                      fillColor: const Color(0xFFF3F4F6),
                      border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide.none),
                      contentPadding: const EdgeInsets.all(12),
                    ),
                  ),
                  const SizedBox(height: 20),
                  Text('Triệu chứng đi kèm (không bắt buộc)',
                      style: GoogleFonts.beVietnamPro(
                          fontSize: 14,
                          fontWeight: FontWeight.bold,
                          color: const Color(0xFF374151))),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _symptomsCtrl,
                    maxLines: 3,
                    style: GoogleFonts.beVietnamPro(
                        fontSize: 16, color: const Color(0xFF111827)),
                    decoration: InputDecoration(
                      hintText: 'Ví dụ: Máy lịm dần, khói đen...',
                      hintStyle: GoogleFonts.beVietnamPro(
                          color: const Color(0xFF9CA3AF)),
                      filled: true,
                      fillColor: const Color(0xFFF3F4F6),
                      border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide.none),
                      contentPadding: const EdgeInsets.all(12),
                    ),
                  ),
                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    height: 52,
                    child: ElevatedButton.icon(
                      onPressed: _loading ? null : _diagnose,
                      icon: _loading
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                  color: Colors.white, strokeWidth: 2),
                            )
                          : const Icon(Icons.send_rounded,
                              color: Colors.white, size: 18),
                      label: Text(
                          _loading ? 'Đang phân tích...' : 'Tra cứu bằng AI',
                          style: GoogleFonts.beVietnamPro(
                              color: Colors.white,
                              fontWeight: FontWeight.bold)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _loading
                            ? const Color(0xFF94A3B8)
                            : const Color(0xFF3B82F6),
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12)),
                        elevation: 0,
                      ),
                    ),
                  ),
                ],
              ),
            ),

            // Result card
            if (_result != null) ...[
              const SizedBox(height: 16),
              Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: const Border(
                    left: BorderSide(color: Color(0xFFF59E0B), width: 4),
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withOpacity(0.05),
                      blurRadius: 8,
                    )
                  ],
                ),
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.warning_amber_rounded,
                            color: Color(0xFFF59E0B), size: 20),
                        const SizedBox(width: 8),
                        Text('Phân tích kỹ thuật',
                            style: GoogleFonts.beVietnamPro(
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                                color: const Color(0xFFD97706))),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text(
                      _result!['reasoning'] ?? '',
                      style: GoogleFonts.beVietnamPro(
                          fontSize: 15,
                          color: const Color(0xFF1F2937),
                          height: 1.6),
                    ),
                    if (_result!['solution_steps'] != null) ...[
                      const SizedBox(height: 16),
                      Text('Các bước xử lý đề xuất:',
                          style: GoogleFonts.beVietnamPro(
                              fontSize: 14,
                              fontWeight: FontWeight.bold,
                              color: const Color(0xFF374151))),
                      const SizedBox(height: 8),
                      ...(_result!['solution_steps'] as List)
                          .map((step) => Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Row(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      width: 6,
                                      height: 6,
                                      margin: const EdgeInsets.only(
                                          top: 7, right: 10),
                                      decoration: const BoxDecoration(
                                        color: Color(0xFF3B82F6),
                                        shape: BoxShape.circle,
                                      ),
                                    ),
                                    Expanded(
                                      child: Text(step,
                                          style: GoogleFonts.beVietnamPro(
                                              fontSize: 14,
                                              color:
                                                  const Color(0xFF4B5563),
                                              height: 1.5)),
                                    ),
                                  ],
                                ),
                              )),
                    ],
                    if (_result!['keywords'] != null) ...[
                      const SizedBox(height: 20),
                      const Divider(color: Color(0xFFF3F4F6)),
                      const SizedBox(height: 12),
                      Text('Từ khóa tìm kiếm Manual:',
                          style: GoogleFonts.beVietnamPro(
                              fontSize: 12,
                              color: const Color(0xFF9CA3AF),
                              fontStyle: FontStyle.italic)),
                      Text(
                          (_result!['keywords'] as List).join(', '),
                          style: GoogleFonts.beVietnamPro(
                              fontSize: 13, color: const Color(0xFF6B7280))),
                    ],
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
