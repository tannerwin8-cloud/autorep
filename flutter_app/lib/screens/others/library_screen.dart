import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class LibraryScreen extends StatefulWidget {
  const LibraryScreen({super.key});

  @override
  State<LibraryScreen> createState() => _LibraryScreenState();
}

class _LibraryScreenState extends State<LibraryScreen> {
  String _filter = 'all';
  final _searchCtrl = TextEditingController();

  static const List<Map<String, dynamic>> _docs = [
    {
      'title': 'Catalog SY215C - Sany',
      'type': 'pdf',
      'category': 'manual',
      'size': '12.4 MB',
      'date': '2025-01-10',
      'icon': Icons.picture_as_pdf_rounded,
      'color': Color(0xFFEF4444),
    },
    {
      'title': 'Bảng tra mã lỗi Howo T7H',
      'type': 'xlsx',
      'category': 'table',
      'size': '2.1 MB',
      'date': '2025-02-15',
      'icon': Icons.table_chart_rounded,
      'color': Color(0xFF10B981),
    },
    {
      'title': 'Quy trình bảo dưỡng định kỳ',
      'type': 'pdf',
      'category': 'manual',
      'size': '5.8 MB',
      'date': '2025-03-01',
      'icon': Icons.picture_as_pdf_rounded,
      'color': Color(0xFFEF4444),
    },
    {
      'title': 'Sơ đồ thủy lực SY330C',
      'type': 'dwg',
      'category': 'diagram',
      'size': '8.2 MB',
      'date': '2025-01-20',
      'icon': Icons.schema_rounded,
      'color': Color(0xFF3B82F6),
    },
  ];

  @override
  Widget build(BuildContext context) {
    final filtered = _docs
        .where((d) =>
            (_filter == 'all' || d['category'] == _filter) &&
            d['title']
                .toString()
                .toLowerCase()
                .contains(_searchCtrl.text.toLowerCase()))
        .toList();

    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      appBar: AppBar(
        title: Text('Thư viện Tài liệu',
            style: GoogleFonts.beVietnamPro(fontWeight: FontWeight.bold)),
        backgroundColor: Colors.white,
        elevation: 0,
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                TextField(
                  controller: _searchCtrl,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                    hintText: 'Tìm kiếm tài liệu...',
                    prefixIcon: const Icon(Icons.search_rounded),
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide:
                            const BorderSide(color: Color(0xFFE2E8F0))),
                    enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide:
                            const BorderSide(color: Color(0xFFE2E8F0))),
                  ),
                ),
                const SizedBox(height: 12),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      for (final f in [
                        ['all', 'Tất cả'],
                        ['manual', 'Sổ tay'],
                        ['table', 'Bảng tra'],
                        ['diagram', 'Sơ đồ'],
                      ])
                        GestureDetector(
                          onTap: () =>
                              setState(() => _filter = f[0]),
                          child: Container(
                            margin: const EdgeInsets.only(right: 8),
                            padding: const EdgeInsets.symmetric(
                                horizontal: 16, vertical: 8),
                            decoration: BoxDecoration(
                              color: _filter == f[0]
                                  ? const Color(0xFF2563EB)
                                  : Colors.white,
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(
                                color: _filter == f[0]
                                    ? const Color(0xFF2563EB)
                                    : const Color(0xFFE5E7EB),
                              ),
                            ),
                            child: Text(f[1],
                                style: GoogleFonts.beVietnamPro(
                                  fontSize: 13,
                                  color: _filter == f[0]
                                      ? Colors.white
                                      : const Color(0xFF374151),
                                  fontWeight: FontWeight.w600,
                                )),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: filtered.length,
              itemBuilder: (_, i) {
                final doc = filtered[i];
                return Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                          color: Colors.black.withOpacity(0.05),
                          blurRadius: 6)
                    ],
                  ),
                  child: ListTile(
                    leading: Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: (doc['color'] as Color).withOpacity(0.12),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(doc['icon'] as IconData,
                          color: doc['color'] as Color, size: 22),
                    ),
                    title: Text(doc['title'] as String,
                        style: GoogleFonts.beVietnamPro(
                            fontWeight: FontWeight.w600, fontSize: 14)),
                    subtitle: Text('${doc['size']} · ${doc['date']}',
                        style: GoogleFonts.beVietnamPro(
                            fontSize: 12, color: Colors.grey)),
                    trailing: IconButton(
                      icon: const Icon(Icons.download_rounded,
                          color: Color(0xFF3B82F6)),
                      onPressed: () {},
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
