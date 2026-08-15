import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import '../../providers/project_provider.dart';
import '../../services/api_service.dart';

class DailyLogScreen extends StatefulWidget {
  const DailyLogScreen({super.key});

  @override
  State<DailyLogScreen> createState() => _DailyLogScreenState();
}

class _DailyLogScreenState extends State<DailyLogScreen> {
  List<dynamic> _machines = [];
  dynamic _selectedMachine;
  bool _fetching = true;
  bool _loading = false;

  final _hoursCtrl = TextEditingController();
  final _odoCtrl = TextEditingController();
  final _noteCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _fetchMachines();
  }

  @override
  void dispose() {
    _hoursCtrl.dispose();
    _odoCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _fetchMachines() async {
    try {
      final response = await ApiService.get('/api/machines/all');
      final data = (response['data'] ?? response) as List;
      final projectId =
          context.read<ProjectProvider>().selectedProject?.id;
      setState(() {
        _machines = projectId != null
            ? data.where((m) => m['project_id'] == projectId).toList()
            : data;
        _fetching = false;
      });
    } catch (_) {
      setState(() => _fetching = false);
    }
  }

  Future<void> _handleSubmit() async {
    if (_selectedMachine == null) {
      _showSnack('Vui lòng chọn máy/xe');
      return;
    }
    if (_hoursCtrl.text.isEmpty) {
      _showSnack('Vui lòng nhập số giờ chạy');
      return;
    }

    setState(() => _loading = true);
    try {
      await ApiService.post('/api/daily-logs', {
        'machine_id': _selectedMachine['id'],
        'hours_added': double.parse(_hoursCtrl.text),
        'odo_km': _odoCtrl.text.isNotEmpty ? double.parse(_odoCtrl.text) : 0,
        'note': _noteCtrl.text,
        'date': DateTime.now().toIso8601String().split('T')[0],
      });

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Đã lưu nhật ký lái xe thành công!'),
            backgroundColor: Color(0xFF10B981),
            behavior: SnackBarBehavior.floating,
          ),
        );
        Navigator.pop(context);
      }
    } catch (e) {
      if (mounted) _showSnack('Lỗi: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showSnack(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        behavior: SnackBarBehavior.floating,
        backgroundColor: const Color(0xFFEF4444),
      ),
    );
  }

  void _showMachinePicker(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) {
        return DraggableScrollableSheet(
          initialChildSize: 0.75,
          minChildSize: 0.5,
          maxChildSize: 0.9,
          expand: false,
          builder: (context, scrollController) {
            return _MachinePickerSheet(
              machines: _machines,
              selectedMachine: _selectedMachine,
              scrollController: scrollController,
              onSelect: (m) {
                setState(() => _selectedMachine = m);
              },
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F9),
      appBar: AppBar(
        title: Text(
          'Nhật ký Hoạt động',
          style: GoogleFonts.beVietnamPro(
            fontWeight: FontWeight.w900,
            fontSize: 18,
            letterSpacing: -0.5,
          ),
        ),
        backgroundColor: Colors.white,
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _label('1. Chọn Thiết bị / Xe (*)'),
            const SizedBox(height: 8),
            _fetching
                ? const Center(
                    child: Padding(
                      padding: EdgeInsets.all(16.0),
                      child: CircularProgressIndicator(color: Color(0xFF123788)),
                    ),
                  )
                : GestureDetector(
                    onTap: () => _showMachinePicker(context),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: _selectedMachine != null
                              ? const Color(0xFF123788)
                              : const Color(0xFFE5E7EB),
                          width: _selectedMachine != null ? 1.5 : 1,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.02),
                            blurRadius: 6,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: const Color(0xFF123788).withOpacity(0.08),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: const Icon(
                              Icons.local_shipping_rounded,
                              color: Color(0xFF123788),
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _selectedMachine != null
                                      ? '${_selectedMachine['code']}'
                                      : 'Chọn máy / xe...',
                                  style: GoogleFonts.beVietnamPro(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w900,
                                    color: _selectedMachine != null
                                        ? const Color(0xFF1F2937)
                                        : const Color(0xFF9CA3AF),
                                  ),
                                ),
                                if (_selectedMachine != null) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    '${_selectedMachine['name']}',
                                    style: GoogleFonts.beVietnamPro(
                                      fontSize: 12,
                                      color: const Color(0xFF6B7280),
                                      fontWeight: FontWeight.w500,
                                    ),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const Icon(
                            Icons.keyboard_arrow_down_rounded,
                            color: Color(0xFF9CA3AF),
                          ),
                        ],
                      ),
                    ),
                  ),
            const SizedBox(height: 24),
            _label('2. Số giờ chạy (Hours) (*)'),
            const SizedBox(height: 8),
            _input(
              controller: _hoursCtrl,
              hint: 'Ví dụ: 8.5',
              type: TextInputType.numberWithOptions(decimal: true),
              icon: Icons.hourglass_bottom_rounded,
            ),
            const SizedBox(height: 20),
            _label('3. Chỉ số ODO (Km - nếu có)'),
            const SizedBox(height: 8),
            _input(
              controller: _odoCtrl,
              hint: 'Ví dụ: 12500',
              type: TextInputType.number,
              icon: Icons.add_road_rounded,
            ),
            const SizedBox(height: 20),
            _label('4. Ghi chú / Sự cố (nếu có)'),
            const SizedBox(height: 8),
            _input(
              controller: _noteCtrl,
              hint: 'Tình trạng máy, lỗi phát sinh...',
              type: TextInputType.text,
              icon: Icons.edit_note_rounded,
              multiline: true,
            ),
            const SizedBox(height: 32),
            SizedBox(
              width: double.infinity,
              height: 56,
              child: ElevatedButton(
                onPressed: _loading ? null : _handleSubmit,
                child: _loading
                    ? const SizedBox(
                        width: 24,
                        height: 24,
                        child: CircularProgressIndicator(
                          color: Colors.white,
                          strokeWidth: 2.5,
                        ),
                      )
                    : Text(
                        'GỬI NHẬT KÝ HOẠT ĐỘNG',
                        style: GoogleFonts.beVietnamPro(
                          color: Colors.white,
                          fontWeight: FontWeight.w900,
                          fontSize: 15,
                          letterSpacing: 0.5,
                        ),
                      ),
              ),
            ),
            const SizedBox(height: 40),
          ],
        ),
      ),
    );
  }

  Widget _label(String text) {
    return Text(
      text,
      style: GoogleFonts.beVietnamPro(
        fontSize: 14,
        fontWeight: FontWeight.w900,
        color: const Color(0xFF374151),
        letterSpacing: -0.2,
      ),
    );
  }

  Widget _input({
    required TextEditingController controller,
    required String hint,
    required TextInputType type,
    required IconData icon,
    bool multiline = false,
  }) {
    return TextField(
      controller: controller,
      keyboardType: type,
      maxLines: multiline ? 4 : 1,
      style: GoogleFonts.beVietnamPro(fontSize: 15, color: const Color(0xFF1F2937), fontWeight: FontWeight.w600),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: GoogleFonts.beVietnamPro(color: const Color(0xFF9CA3AF), fontSize: 14, fontWeight: FontWeight.w400),
        prefixIcon: Icon(icon, color: const Color(0xFF9CA3AF), size: 22),
      ),
    );
  }
}

class _MachinePickerSheet extends StatefulWidget {
  final List<dynamic> machines;
  final dynamic selectedMachine;
  final ScrollController scrollController;
  final ValueChanged<dynamic> onSelect;

  const _MachinePickerSheet({
    required this.machines,
    required this.selectedMachine,
    required this.scrollController,
    required this.onSelect,
  });

  @override
  State<_MachinePickerSheet> createState() => _MachinePickerSheetState();
}

class _MachinePickerSheetState extends State<_MachinePickerSheet> {
  String _searchQuery = '';

  @override
  Widget build(BuildContext context) {
    final filtered = widget.machines.where((m) {
      final code = (m['code'] ?? '').toString().toLowerCase();
      final name = (m['name'] ?? '').toString().toLowerCase();
      final query = _searchQuery.toLowerCase();
      return code.contains(query) || name.contains(query);
    }).toList();

    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 0),
      child: Column(
        children: [
          Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: const Color(0xFFE5E7EB),
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Chọn Thiết bị / Xe',
                style: GoogleFonts.beVietnamPro(
                  fontSize: 18,
                  fontWeight: FontWeight.w900,
                  color: const Color(0xFF1F2937),
                ),
              ),
              IconButton(
                icon: const Icon(Icons.close_rounded),
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            decoration: BoxDecoration(
              color: const Color(0xFFF3F4F6),
              borderRadius: BorderRadius.circular(14),
            ),
            child: TextField(
              onChanged: (val) => setState(() => _searchQuery = val),
              style: GoogleFonts.beVietnamPro(fontSize: 14),
              decoration: InputDecoration(
                hintText: 'Tìm theo mã hoặc tên thiết bị...',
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
          const SizedBox(height: 16),
          Expanded(
            child: ListView.separated(
              controller: widget.scrollController,
              itemCount: filtered.length,
              separatorBuilder: (_, __) => const Divider(color: Color(0xFFF1F5F9), height: 1),
              itemBuilder: (context, index) {
                final m = filtered[index];
                final isSelected = widget.selectedMachine?['id'] == m['id'];

                return ListTile(
                  contentPadding: const EdgeInsets.symmetric(vertical: 6, horizontal: 8),
                  title: Text(
                    m['code'] ?? '',
                    style: GoogleFonts.beVietnamPro(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                      color: isSelected ? const Color(0xFF123788) : const Color(0xFF1F2937),
                    ),
                  ),
                  subtitle: Text(
                    m['name'] ?? '',
                    style: GoogleFonts.beVietnamPro(
                      fontSize: 12,
                      color: const Color(0xFF6B7280),
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  trailing: isSelected
                      ? const Icon(Icons.check_circle_rounded, color: Color(0xFF123788))
                      : null,
                  onTap: () {
                    widget.onSelect(m);
                    Navigator.pop(context);
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
