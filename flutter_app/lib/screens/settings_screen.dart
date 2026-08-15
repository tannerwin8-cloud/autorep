import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../providers/auth_provider.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  bool _notifications = true;

  Future<void> _handleLogout(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text('Đăng xuất',
            style: GoogleFonts.beVietnamPro(fontWeight: FontWeight.bold)),
        content: Text('Bạn có chắc chắn muốn đăng xuất?',
            style: GoogleFonts.beVietnamPro()),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text('Hủy',
                style: GoogleFonts.beVietnamPro(color: Colors.grey)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text('Đăng xuất',
                style: GoogleFonts.beVietnamPro(
                    color: Colors.red, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );

    if (confirmed == true && context.mounted) {
      await context.read<AuthProvider>().logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();

    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      body: SingleChildScrollView(
        child: Column(
          children: [
            // Profile section
            Container(
              color: Colors.white,
              padding: const EdgeInsets.fromLTRB(0, 80, 0, 32),
              child: Column(
                children: [
                  CircleAvatar(
                    radius: 40,
                    backgroundColor: const Color(0xFF3B82F6),
                    child: Text(
                      auth.userInitials,
                      style: GoogleFonts.beVietnamPro(
                          color: Colors.white,
                          fontSize: 24,
                          fontWeight: FontWeight.bold),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    auth.displayName,
                    style: GoogleFonts.beVietnamPro(
                        fontSize: 20, fontWeight: FontWeight.bold),
                  ),
                  Text(
                    auth.displayEmail,
                    style: GoogleFonts.beVietnamPro(
                        fontSize: 14, color: const Color(0xFF6B7280)),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 24),

            // Account section
            _Section(
              title: 'TÀI KHOẢN',
              children: [
                _SettingsItem(
                  icon: Icons.person_outline_rounded,
                  title: 'Thông tin cá nhân',
                  onTap: () {},
                ),
                _SettingsItem(
                  icon: Icons.security_rounded,
                  title: 'Bảo mật & Mật khẩu',
                  onTap: () {},
                ),
              ],
            ),

            const SizedBox(height: 24),

            // App section
            _Section(
              title: 'ỨNG DỤNG',
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 16, vertical: 4),
                  child: Container(
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      boxShadow: [
                        BoxShadow(
                            color: Colors.black.withOpacity(0.04),
                            blurRadius: 4)
                      ],
                    ),
                    child: ListTile(
                      leading: const Icon(Icons.notifications_outlined,
                          color: Color(0xFF6B7280)),
                      title: Text('Thông báo đẩy',
                          style: GoogleFonts.beVietnamPro(fontSize: 16)),
                      trailing: Switch(
                        value: _notifications,
                        onChanged: (v) =>
                            setState(() => _notifications = v),
                        activeColor: const Color(0xFF3B82F6),
                      ),
                    ),
                  ),
                ),
                _SettingsItem(
                  icon: Icons.language_rounded,
                  title: 'Ngôn ngữ',
                  trailing: Text('Tiếng Việt',
                      style: GoogleFonts.beVietnamPro(
                          color: const Color(0xFF6B7280))),
                  onTap: () {},
                ),
              ],
            ),

            const SizedBox(height: 24),

            // Logout
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Container(
                decoration: BoxDecoration(
                  color: const Color(0xFFFEE2E2),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFFECACA)),
                ),
                child: ListTile(
                  onTap: () => _handleLogout(context),
                  title: Text(
                    'Đăng xuất',
                    textAlign: TextAlign.center,
                    style: GoogleFonts.beVietnamPro(
                        color: const Color(0xFFEF4444),
                        fontWeight: FontWeight.bold,
                        fontSize: 16),
                  ),
                ),
              ),
            ),

            const SizedBox(height: 32),
            Text(
              'Phiên bản 1.0.0 (Vincons Alpha)',
              style: GoogleFonts.beVietnamPro(
                  fontSize: 12, color: const Color(0xFF9CA3AF)),
            ),
            const SizedBox(height: 40),
          ],
        ),
      ),
    );
  }
}

class _Section extends StatelessWidget {
  final String title;
  final List<Widget> children;
  const _Section({required this.title, required this.children});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 24, bottom: 8),
          child: Text(
            title,
            style: GoogleFonts.beVietnamPro(
                fontSize: 13,
                fontWeight: FontWeight.bold,
                color: const Color(0xFF9CA3AF),
                letterSpacing: 0.5),
          ),
        ),
        ...children,
      ],
    );
  }
}

class _SettingsItem extends StatelessWidget {
  final IconData icon;
  final String title;
  final Widget? trailing;
  final VoidCallback onTap;
  const _SettingsItem(
      {required this.icon,
      required this.title,
      this.trailing,
      required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        elevation: 1,
        shadowColor: Colors.black12,
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Icon(icon, color: const Color(0xFF6B7280), size: 22),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(title,
                      style:
                          GoogleFonts.beVietnamPro(fontSize: 16, color: const Color(0xFF374151))),
                ),
                trailing ??
                    const Icon(Icons.chevron_right,
                        color: Color(0xFF9CA3AF), size: 18),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
