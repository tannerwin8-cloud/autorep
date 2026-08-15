// src/screens/SettingsScreen.tsx
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView, Alert, Switch, Platform, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function SettingsScreen() {
  const { user, logout } = useAuth();
  const { theme, colors, setTheme } = useTheme();

  const handleLogout = () => {
    Alert.alert(
      'Xác nhận đăng xuất',
      'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản này?',
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Đăng xuất', style: 'destructive', onPress: logout }
      ]
    );
  };

  const isDarkMode = theme === 'dark';

  const handleThemeChange = (value: boolean) => {
    setTheme(value ? 'dark' : 'light');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scroll}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Cài đặt</Text>
        </View>

        {/* User Card */}
        <View style={[styles.userCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.avatarBox, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>{user?.name?.charAt(0).toUpperCase() || 'U'}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={[styles.userName, { color: colors.text }]}>{user?.name || 'Người dùng Vincons'}</Text>
            <Text style={[styles.userRole, { color: colors.accent }]}>{user?.role?.toUpperCase() || 'MEMBER'}</Text>
            {user?.department && (
              <Text style={[styles.userDept, { color: colors.textMuted }]}>Phòng ban: {user.department}</Text>
            )}
          </View>
        </View>

        {/* Group 1: Hệ thống */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Hệ thống</Text>
        <View style={[styles.menuGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.menuItem, { borderBottomColor: colors.border }]}>
            <View style={styles.menuLeft}>
              <Ionicons name="cloud-outline" size={20} color="#60a5fa" />
              <Text style={[styles.menuText, { color: colors.text }]}>Máy chủ API</Text>
            </View>
            <Text style={[styles.menuValue, { color: colors.textMuted }]}>https://qlmmtb.io.vn</Text>
          </View>

          {/* Theme switcher */}
          <View style={[styles.menuItem, { borderBottomColor: colors.border }]}>
            <View style={styles.menuLeft}>
              <Ionicons name={isDarkMode ? "moon-outline" : "sunny-outline"} size={20} color={isDarkMode ? "#a78bfa" : "#eab308"} />
              <Text style={[styles.menuText, { color: colors.text }]}>Chế độ tối (Dark Mode)</Text>
            </View>
            <Switch
              value={isDarkMode}
              onValueChange={handleThemeChange}
              trackColor={{ false: '#cbd5e1', true: '#2563eb' }}
              thumbColor={isDarkMode ? '#ffffff' : '#f4f4f5'}
            />
          </View>

          <View style={[styles.menuItem, { borderBottomColor: colors.border }]}>
            <View style={styles.menuLeft}>
              <Ionicons name="information-circle-outline" size={20} color="#34d399" />
              <Text style={[styles.menuText, { color: colors.text }]}>Phiên bản ứng dụng</Text>
            </View>
            <Text style={[styles.menuValue, { color: colors.textMuted }]}>1.0.0</Text>
          </View>
        </View>

        {/* Group 2: Tài khoản */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Tài khoản</Text>
        <View style={[styles.menuGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity style={[styles.menuItem, { borderBottomColor: colors.border }]} onPress={handleLogout}>
            <View style={styles.menuLeft}>
              <Ionicons name="log-out-outline" size={20} color="#f87171" />
              <Text style={[styles.menuText, { color: '#f87171' }]}>Đăng xuất</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.copyright, { color: colors.textMuted }]}>© 2026 VINCONS. All rights reserved.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { 
    flex: 1, 
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ? StatusBar.currentHeight + 8 : 35) : 0 
  },
  scroll: { flex: 1, padding: 20 },

  header: { paddingVertical: 16, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '900' },
  
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
  },
  avatarBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  avatarText: { fontSize: 24, fontWeight: '800', color: '#fff' },
  userInfo: { flex: 1 },
  userName: { fontSize: 18, fontWeight: '850' },
  userRole: { fontSize: 11, fontWeight: '800', marginTop: 4, letterSpacing: 0.5 },
  userDept: { fontSize: 12, marginTop: 4 },

  sectionTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10, paddingLeft: 4 },
  menuGroup: { borderRadius: 20, borderWidth: 1, overflow: 'hidden', marginBottom: 24 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuText: { fontSize: 14, fontWeight: '600' },
  menuValue: { fontSize: 13, fontWeight: '500' },
  copyright: { textAlign: 'center', fontSize: 11, marginTop: 12, marginBottom: 40 },
});
