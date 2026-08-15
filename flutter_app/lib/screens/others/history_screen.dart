import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../providers/project_provider.dart';
import '../../services/api_service.dart';
import 'package:intl/intl.dart';

class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  List<dynamic> _history = [];
  bool _loading = true;
  bool _refreshing = false;
  final _supabase = Supabase.instance.client;

  @override
  void initState() {
    super.initState();
    _fetchHistory();
  }

  Future<void> _fetchHistory() async {
    try {
      final projectId =
          context.read<ProjectProvider>().selectedProject?.id;
      final response = await ApiService.get(
        '/api/repairs${projectId != null ? '?projectId=$projectId' : ''}',
      );
      final data = response['data'] ?? response;
      setState(() {
        _history = (data as List).map((t) => {
              ...t,
              'machine_code': t['machine_code'] ?? t['machines']?['code'],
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

  void _showAddHistoryModal() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => _AddHistorySheet(
        supabase: _supabase,
        onSaved: () {
          Navigator.pop(context);
          setState(() => _loading = true);
          _fetchHistory();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      appBar: AppBar(
        title: Text('Lịch sử Sửa chữa',
            style: GoogleFonts.beVietnamPro(
                fontWeight: FontWeight.bold, fontSize: 22)),
        backgroundColor: Colors.white,
        centerTitle: false,
        elevation: 0,
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: CircleAvatar(
              backgroundColor: const Color(0xFF3B82F6),
              child: IconButton(
                icon: const Icon(Icons.add, color: Colors.white),
                onPressed: _showAddHistoryModal,
              ),
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          setState(() => _refreshing = true);
          await _fetchHistory();
        },
        color: const Color(0xFF2563EB),
        child: _loading
            ? const Center(
                child:
                    CircularProgressIndicator(color: Color(0xFF3B82F6)))
            : _history.isEmpty
                ? Center(
                    child: Text('Chưa có lịch sử sửa chữa.',
                        style: GoogleFonts.beVietnamPro(
                            color: Colors.grey)))
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _history.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(height: 12),
                    itemBuilder: (_, i) {
                      final item = _history[i];
                      final status = item['status'] ?? '';
                      final isCompleted = status == 'completed';
                      return Material(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        elevation: 2,
                        shadowColor: Colors.black12,
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment:
                                CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 8, vertical: 4),
                                    decoration: BoxDecoration(
                                      color:
                                          const Color(0xFFF8FAFC),
                                      borderRadius:
                                          BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      item['machine_code'] ?? '---',
                                      style: GoogleFonts.beVietnamPro(
                                          fontSize: 18,
                                          fontWeight: FontWeight.bold,
                                          color:
                                              const Color(0xFF111827)),
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 10, vertical: 6),
                                    decoration: BoxDecoration(
                                      color: isCompleted
                                          ? const Color(0xFF10B981)
                                              .withOpacity(0.12)
                                          : const Color(0xFF6B7280)
                                              .withOpacity(0.12),
                                      borderRadius:
                                          BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      isCompleted
                                          ? 'Hoàn thành'
                                          : status,
                                      style: GoogleFonts.beVietnamPro(
                                        color: isCompleted
                                            ? const Color(0xFF10B981)
                                            : const Color(0xFF6B7280),
                                        fontSize: 12,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Text(
                                item['description'] ?? '',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: GoogleFonts.beVietnamPro(
                                    fontSize: 15,
                                    color: const Color(0xFF4B5563)),
                              ),
                              const SizedBox(height: 12),
                              Divider(
                                  height: 1,
                                  color: Colors.grey.shade100),
                              const SizedBox(height: 12),
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    item['date'] != null
                                        ? '📅 ${DateFormat('dd/MM/yyyy').format(DateTime.parse(item['date']))}'
                                        : '📅 ---',
                                    style: GoogleFonts.beVietnamPro(
                                        fontSize: 13,
                                        color:
                                            const Color(0xFF64748B),
                                        fontWeight: FontWeight.w500),
                                  ),
                                  Text(
                                    item['machines']?['name'] ?? '',
                                    style: GoogleFonts.beVietnamPro(
                                        fontSize: 13,
                                        color:
                                            const Color(0xFF94A3B8),
                                        fontWeight: FontWeight.w500),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
      ),
    );
  }
}

class _AddHistorySheet extends StatefulWidget {
  final SupabaseClient supabase;
  final VoidCallback onSaved;
  const _AddHistorySheet({required this.supabase, required this.onSaved});

  @override
  State<_AddHistorySheet> createState() => _AddHistorySheetState();
}

class _AddHistorySheetState extends State<_AddHistorySheet> {
  final _machineCodeCtrl = TextEditingController();
  final _dateCtrl = TextEditingController();
  final _hoursCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _dateCtrl.text = DateFormat('yyyy-MM-dd').format(DateTime.now());
  }

  @override
  void dispose() {
    _machineCodeCtrl.dispose();
    _dateCtrl.dispose();
    _hoursCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_machineCodeCtrl.text.trim().isEmpty ||
        _descCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng nhập Mã máy và Nội dung')),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      final machineRes = await widget.supabase
          .from('machines')
          .select('id')
          .ilike('code', _machineCodeCtrl.text.trim())
          .maybeSingle();

      if (machineRes == null) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
                content: Text('Không tìm thấy máy với mã này')),
          );
        }
        return;
      }

      await widget.supabase.from('repair_tickets').insert({
        'machine_id': machineRes['id'],
        'type': 'maintenance',
        'status': 'completed',
        'description': _descCtrl.text,
        'odo_hours': _hoursCtrl.text.isNotEmpty
            ? double.parse(_hoursCtrl.text)
            : 0,
        'entry_time': DateTime.parse(_dateCtrl.text).toIso8601String(),
        'ticket_number':
            'LS-${_machineCodeCtrl.text.trim()}-${DateTime.now().millisecondsSinceEpoch.toString().substring(9)}',
      });

      if (mounted) widget.onSaved();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Lỗi: $e')));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Widget _field(String label, TextEditingController ctrl,
      {TextInputType? type, bool multiline = false}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label.toUpperCase(),
            style: GoogleFonts.beVietnamPro(
                fontSize: 11,
                fontWeight: FontWeight.bold,
                color: const Color(0xFF475569),
                letterSpacing: 0.5)),
        const SizedBox(height: 8),
        TextField(
          controller: ctrl,
          keyboardType: type,
          maxLines: multiline ? 4 : 1,
          textCapitalization: label.contains('Mã')
              ? TextCapitalization.characters
              : TextCapitalization.sentences,
          style: GoogleFonts.beVietnamPro(
              fontSize: 16, color: const Color(0xFF0F172A)),
          decoration: InputDecoration(
            filled: true,
            fillColor: const Color(0xFFF8FAFC),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
            ),
            contentPadding: const EdgeInsets.symmetric(
                horizontal: 16, vertical: 14),
          ),
        ),
        const SizedBox(height: 20),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 20,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Nhập Lịch sử Cũ',
                  style: GoogleFonts.beVietnamPro(
                      fontSize: 20, fontWeight: FontWeight.bold)),
              IconButton(
                icon: const Icon(Icons.close),
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
          const SizedBox(height: 16),
          _field('Mã thiết bị / Xe *', _machineCodeCtrl),
          _field('Ngày thực hiện (YYYY-MM-DD)', _dateCtrl),
          _field('Số giờ (tùy chọn)', _hoursCtrl,
              type: TextInputType.number),
          _field('Nội dung sửa chữa / bảo dưỡng *', _descCtrl,
              multiline: true),
          SizedBox(
            height: 56,
            child: ElevatedButton(
              onPressed: _submitting ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF3B82F6),
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16)),
                elevation: 0,
              ),
              child: _submitting
                  ? const CircularProgressIndicator(color: Colors.white)
                  : Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.check_circle, color: Colors.white),
                        const SizedBox(width: 8),
                        Text('Lưu Lịch Sử',
                            style: GoogleFonts.beVietnamPro(
                                color: Colors.white,
                                fontWeight: FontWeight.bold,
                                fontSize: 16)),
                      ],
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
