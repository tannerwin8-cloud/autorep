import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../services/api_service.dart';
import 'package:intl/intl.dart';

class CTMSSyncScreen extends StatefulWidget {
  const CTMSSyncScreen({super.key});

  @override
  State<CTMSSyncScreen> createState() => _CTMSSyncScreenState();
}

class _CTMSSyncScreenState extends State<CTMSSyncScreen> {
  final _codeCtrl = TextEditingController();
  bool _loading = false;
  Map<String, dynamic>? _health;
  List<dynamic> _syncHistory = [];

  @override
  void initState() {
    super.initState();
    _checkHealth();
  }

  @override
  void dispose() {
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _checkHealth() async {
    try {
      final data = await ApiService.get('/api/ctms/health');
      setState(() => _health = data);
    } catch (_) {}
  }

  Future<void> _handleSync() async {
    if (_codeCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng nhập mã máy cần đồng bộ')),
      );
      return;
    }

    setState(() => _loading = true);
    try {
      await ApiService.post(
          '/api/ctms/sync', {'machineCode': _codeCtrl.text.trim()});
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
                'Đã đồng bộ xong dữ liệu cho máy ${_codeCtrl.text}'),
            backgroundColor: const Color(0xFF10B981),
          ),
        );
        _fetchHistory();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Đồng bộ thất bại: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _fetchHistory() async {
    if (_codeCtrl.text.isEmpty) return;
    try {
      final data =
          await ApiService.get('/api/ctms/history?code=${_codeCtrl.text}');
      setState(() => _syncHistory = data['history'] ?? []);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final isOnline = _health?['status'] == 'ok';

    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      appBar: AppBar(
        title: Text('Đồng bộ GPS / CTMS',
            style: GoogleFonts.beVietnamPro(fontWeight: FontWeight.bold)),
        backgroundColor: Colors.white,
        elevation: 0,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Health card
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: const Border(
                  left: BorderSide(color: Color(0xFF10B981), width: 4)),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withOpacity(0.05),
                  blurRadius: 8,
                )
              ],
            ),
            padding: const EdgeInsets.all(20),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Trạng thái hệ thống CTMS',
                        style: GoogleFonts.beVietnamPro(
                            fontSize: 16, fontWeight: FontWeight.bold)),
                    Container(
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        color: _health == null
                            ? const Color(0xFFF59E0B)
                            : isOnline
                                ? const Color(0xFF10B981)
                                : const Color(0xFFEF4444),
                        shape: BoxShape.circle,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    _health == null
                        ? 'Đang kiểm tra kết nối...'
                        : isOnline
                            ? 'Máy chủ đồng bộ đang trực tuyến'
                            : 'Máy chủ đang ngoại tuyến',
                    style: GoogleFonts.beVietnamPro(
                        fontSize: 13, color: const Color(0xFF6B7280)),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Sync card
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              boxShadow: [
                BoxShadow(
                    color: Colors.black.withOpacity(0.05), blurRadius: 8)
              ],
            ),
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Mã thiết bị (CTMS Code)',
                    style: GoogleFonts.beVietnamPro(
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                        color: const Color(0xFF374151))),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _codeCtrl,
                        style: GoogleFonts.beVietnamPro(
                            fontSize: 16, color: const Color(0xFF111827)),
                        decoration: InputDecoration(
                          hintText: 'Ví dụ: EX01, BC05...',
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
                    ),
                    const SizedBox(width: 12),
                    SizedBox(
                      width: 52,
                      height: 52,
                      child: ElevatedButton(
                        onPressed: _loading ? null : _handleSync,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: _loading
                              ? const Color(0xFF94A3B8)
                              : const Color(0xFF3B82F6),
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12)),
                          padding: EdgeInsets.zero,
                          elevation: 0,
                        ),
                        child: _loading
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                    color: Colors.white, strokeWidth: 2),
                              )
                            : const Icon(Icons.wifi_tethering_rounded,
                                color: Colors.white, size: 22),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  'Lưu ý: Quá trình đồng bộ có thể mất 30-60 giây.',
                  style: GoogleFonts.beVietnamPro(
                      fontSize: 12,
                      color: const Color(0xFF9CA3AF),
                      fontStyle: FontStyle.italic),
                ),
              ],
            ),
          ),

          if (_syncHistory.isNotEmpty) ...[
            const SizedBox(height: 16),
            Container(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                boxShadow: [
                  BoxShadow(
                      color: Colors.black.withOpacity(0.05), blurRadius: 8)
                ],
              ),
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Lịch sử đồng bộ gần đây',
                      style: GoogleFonts.beVietnamPro(
                          fontSize: 16, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 12),
                  ..._syncHistory.map((item) => Padding(
                        padding:
                            const EdgeInsets.symmetric(vertical: 8),
                        child: Row(
                          mainAxisAlignment:
                              MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              DateFormat('dd/MM/yyyy HH:mm').format(
                                  DateTime.parse(item['timestamp'])),
                              style: GoogleFonts.beVietnamPro(
                                  fontSize: 14,
                                  color: const Color(0xFF4B5563)),
                            ),
                            Text('${item['hours']} giờ',
                                style: GoogleFonts.beVietnamPro(
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold)),
                          ],
                        ),
                      )),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
