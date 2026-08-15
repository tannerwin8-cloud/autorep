// src/screens/DashboardScreen.tsx
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, SafeAreaView, Modal, FlatList, ActivityIndicator, Platform, StatusBar, Linking } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useProject, Project } from '../context/ProjectContext';
import { getMachinesApi, getRepairsApi, getProjectsApi } from '../lib/api';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';

export default function DashboardScreen() {
  const { theme, colors } = useTheme();
  const { currentProject, setCurrentProject } = useProject();
  const navigation = useNavigation<any>();


  const { user } = useAuth();
  const [stats, setStats] = useState({ totalMachines: 0, activeMachines: 0, pendingRepairs: 0, inProgressRepairs: 0 });
  const [recentRepairs, setRecentRepairs] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Projects select modal state
  const [projectsModal, setProjectsModal] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [qrVisible, setQrVisible] = useState(false);

  const isProjectMatch = (nameA?: string, nameB?: string) => {
    if (!nameA || !nameB) return false;
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/g, '');
    return clean(nameA) === clean(nameB);
  };

  const fetchStats = async () => {
    try {
      setLoading(true);
      const [machinesRes, repairsRes] = await Promise.all([
        getMachinesApi({ 
          limit: 1000, 
          project: currentProject ? currentProject.name : undefined 
        }),
        getRepairsApi({ limit: 100 }),
      ]);
      
      let machines = machinesRes?.data || machinesRes || [];
      let repairs = repairsRes?.data || repairsRes || [];

      console.log(`[Dashboard] Chưa lọc: ${machines.length} máy, ${repairs.length} phiếu.`);

      // Lọc dữ liệu theo dự án hiện tại nếu có
      if (currentProject) {
        machines = machines.filter((m: any) => isProjectMatch(m.project_name, currentProject.name));
        repairs = repairs.filter((r: any) => 
          isProjectMatch(r.machines?.project_name, currentProject.name) || 
          isProjectMatch(r.project_name, currentProject.name)
        );
        console.log(`[Dashboard] Đang lọc theo: "${currentProject.name}" -> Còn: ${machines.length} máy, ${repairs.length} phiếu.`);
      }

      setStats({
        totalMachines: machines.length,
        activeMachines: machines.filter((m: any) => m.status === 'active').length,
        pendingRepairs: repairs.filter((r: any) => r.status === 'pending').length,
        inProgressRepairs: repairs.filter((r: any) => r.status === 'in_progress').length,
      });
      
      // Sort repairs by date or created_at descending and get top 3
      const sortedRepairs = [...repairs].sort((a: any, b: any) => {
        const dateA = new Date(a.created_at || a.date).getTime();
        const dateB = new Date(b.created_at || b.date).getTime();
        return dateB - dateA;
      });
      setRecentRepairs(sortedRepairs.slice(0, 3));
    } catch (e) { 
      console.error("[Dashboard] Lỗi tải thống kê:", e); 
    } finally { 
      setLoading(false); 
      setRefreshing(false); 
    }
  };

  const fetchProjects = async () => {
    setLoadingProjects(true);
    try {
      const res = await getProjectsApi();
      if (res.success && res.data) {
        setProjects(res.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [currentProject]);

  const handleOpenProjects = () => {
    setProjectsModal(true);
    fetchProjects();
  };

  const handleSelectProject = (project: Project | null) => {
    setCurrentProject(project);
    setProjectsModal(false);
  };

  const isDark = theme === 'dark';

  const cards = [
    { label: 'Tổng máy móc', value: stats.totalMachines, icon: 'construct', color: isDark ? '#60a5fa' : '#2563eb', bg: isDark ? '#1e293b' : '#ffffff', screen: 'Machines', status: 'all' },
    { label: 'Đang hoạt động', value: stats.activeMachines, icon: 'checkmark-circle', color: isDark ? '#34d399' : '#16a34a', bg: isDark ? '#1e293b' : '#ffffff', screen: 'Machines', status: 'active' },
    { label: 'Phiếu chờ duyệt', value: stats.pendingRepairs, icon: 'time', color: isDark ? '#fbbf24' : '#d97706', bg: isDark ? '#1e293b' : '#ffffff', screen: 'Repairs', status: 'pending' },
    { label: 'Đang sửa chữa', value: stats.inProgressRepairs, icon: 'build', color: isDark ? '#f87171' : '#dc2626', bg: isDark ? '#1e293b' : '#ffffff', screen: 'Repairs', status: 'in_progress' },
  ];



  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchStats(); }} tintColor="#3b82f6" />}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.dateText, { color: colors.textMuted }]}>
              {format(new Date(), 'EEEE, dd/MM/yyyy', { locale: vi })}
            </Text>
            <Text style={[styles.greeting, { color: colors.text }]}>
              Điều Hành Thiết Bị
            </Text>
          </View>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>
              {user?.name?.substring(0, 2).toUpperCase() || 'VC'}
            </Text>
          </View>
        </View>

        {/* Dự án hiện tại */}
        <View style={styles.projectSection}>
          <Text style={[styles.projectLabel, { color: colors.textMuted }]}>Dự án hiện tại</Text>
          <TouchableOpacity onPress={handleOpenProjects} style={[styles.projectBtn, { backgroundColor: colors.card, borderColor: colors.border }]} activeOpacity={0.8}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <Ionicons name="business-outline" size={16} color={colors.primary} />
              <Text style={[styles.projectBtnText, { color: colors.text }]} numberOfLines={1}>
                {currentProject ? currentProject.name : 'Tất cả dự án'}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Grid Statistics */}
        <View style={styles.grid}>
          {cards.map((card, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.card, { backgroundColor: card.bg, borderColor: colors.border }]}
              activeOpacity={0.8}
              onPress={() => navigation.navigate(card.screen, { status: card.status })}
            >
              <View style={[styles.iconBox, { backgroundColor: card.color + '10' }]}>
                <Ionicons name={card.icon as any} size={18} color={card.color} />
              </View>
              <Text style={[styles.cardValue, { color: card.color }]}>{loading ? '—' : card.value}</Text>
              <Text style={[styles.cardLabel, { color: colors.textMuted }]}>{card.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* QR Code Row */}
        <View style={{ paddingHorizontal: 16, marginBottom: 20 }}>
          <TouchableOpacity
            onPress={() => setQrVisible(true)}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              backgroundColor: colors.card,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: 16,
              paddingVertical: 13,
            }}
          >
            <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: isDark ? '#1e293b' : '#eff6ff', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="qr-code-outline" size={20} color="#3b82f6" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>Mã QR Phiếu SC</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>Nhấn để hiển QR — cho người dùng khác quét</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Maintenance Guide Row */}
        <View style={{ paddingHorizontal: 16, marginBottom: 20 }}>
          <TouchableOpacity
            onPress={() => navigation.navigate('MaintenanceGuide')}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              backgroundColor: colors.card,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: 16,
              paddingVertical: 13,
            }}
          >
            <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: isDark ? '#1a3a2e' : '#f0fdf4', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="book-outline" size={20} color="#10b981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>Hướng dẫn Bảo dưỡng</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>Xem quy trình bảo dưỡng định kỳ thiết bị</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Recent Activities Section (Realtime Logs) */}
        <View style={styles.recentSection}>
          <Text style={[styles.recentTitle, { color: colors.text }]}>Giám sát nhật trình thực tế</Text>
          {loading ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 20 }} />
          ) : recentRepairs.length === 0 ? (
            <View style={[styles.emptyRecent, { borderColor: colors.border }]}>
              <Ionicons name="document-text-outline" size={24} color={colors.textMuted} />
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 6 }}>Chưa có hoạt động sửa chữa gần đây</Text>
            </View>
          ) : (
            <View style={styles.recentList}>
              {recentRepairs.map((repair) => {
                const isMaintenance = repair.type === 'maintenance';
                return (
                  <TouchableOpacity
                    key={repair.id}
                    onPress={() => navigation.navigate('Repairs', { ticket_number: repair.ticket_number })}
                    style={[styles.recentItem, { backgroundColor: colors.card, borderColor: colors.border }]}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.recentIcon, { backgroundColor: isMaintenance ? '#10b98115' : '#3b82f615' }]}>
                      <Ionicons 
                        name={isMaintenance ? "settings-outline" : "construct-outline" as any} 
                        size={16} 
                        color={isMaintenance ? '#10b981' : '#3b82f6'} 
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={[styles.recentCode, { color: colors.text }]}>{repair.machine_code}</Text>
                        <Text style={{ fontSize: 9, color: colors.textMuted }}>
                          {repair.date ? format(new Date(repair.date), 'dd/MM HH:mm') : ''}
                        </Text>
                      </View>
                      <Text style={[styles.recentDesc, { color: colors.textMuted }]} numberOfLines={1}>
                        {repair.description || 'Không có mô tả'}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                        <Text style={{ fontSize: 10, color: colors.primary, fontWeight: '700' }}>
                          ODO: {repair.odo_hours || 0} H
                        </Text>
                        <Text style={{ fontSize: 10, color: colors.textMuted }}>·</Text>
                        <Text style={{ fontSize: 10, color: isMaintenance ? '#8b5cf6' : '#3b82f6', fontWeight: '600' }}>
                          {isMaintenance ? 'Bảo dưỡng' : 'Sửa chữa'}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.footerInfo}>
          <Ionicons name="globe-outline" size={13} color={colors.textMuted} />
          <Text style={[styles.footerText, { color: colors.textMuted }]}>  qlmmtb.io.vn</Text>
        </View>
      </ScrollView>

      {/* QR Code Modal */}
      <Modal visible={qrVisible} animationType="fade" transparent onRequestClose={() => setQrVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: colors.modalCard, borderRadius: 20, padding: 28, alignItems: 'center', width: '100%', maxWidth: 320 }}>
            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 20 }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text }}>Mã QR Phiếu SC</Text>
                <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>Quét để mở danh sách phiếu</Text>
              </View>
              <TouchableOpacity onPress={() => setQrVisible(false)} style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* QR Code */}
            <View style={{ padding: 16, backgroundColor: '#ffffff', borderRadius: 12, marginBottom: 16 }}>
              <QRCode
                value="https://qlmmtb.io.vn/repairs"
                size={180}
                color="#1e293b"
                backgroundColor="#ffffff"
              />
            </View>

            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>
              qlmmtb.io.vn/repairs
            </Text>
            {currentProject && (
              <View style={{ marginTop: 8, backgroundColor: isDark ? '#1e293b' : '#eff6ff', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 5 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>{currentProject.name}</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Projects Modal Selection */}
      <Modal visible={projectsModal} animationType="slide" transparent onRequestClose={() => setProjectsModal(false)}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.modalCard, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Chọn dự án công trình</Text>
                <Text style={[styles.modalSub, { color: colors.textMuted }]}>Lọc dữ liệu hiển thị theo công trường</Text>
              </View>
              <TouchableOpacity onPress={() => setProjectsModal(false)} style={[styles.closeBtn, { backgroundColor: colors.background }]}>
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {loadingProjects ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loaderText, { color: colors.textMuted }]}>Đang tải danh sách dự án...</Text>
              </View>
            ) : (
              <FlatList
                data={[{ id: 'all', name: 'Tất cả dự án' }, ...projects]}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{ paddingBottom: 20 }}
                renderItem={({ item }) => {
                  const isSelected = item.id === 'all' ? !currentProject : currentProject?.id === item.id;
                  return (
                    <TouchableOpacity
                      style={[
                        styles.projectItem, 
                        { backgroundColor: colors.card, borderColor: colors.border },
                        isSelected && { borderColor: colors.primary, backgroundColor: isDark ? '#1e3a8a33' : '#eff6ff' }
                      ]}
                      onPress={() => handleSelectProject(item.id === 'all' ? null : item)}
                    >
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <Ionicons name="business" size={18} color={isSelected ? colors.primary : colors.textMuted} />
                        <Text style={[
                          styles.projectItemText, 
                          { color: colors.text },
                          isSelected && { color: colors.accent, fontWeight: '700' }
                        ]}>
                          {item.name}
                        </Text>
                      </View>
                      {isSelected && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { 
    flex: 1, 
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ? StatusBar.currentHeight + 8 : 35) : 0 
  },
  scroll: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 20,
    marginTop: 4 
  },
  dateText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  greeting: { fontSize: 20, fontWeight: '900', letterSpacing: -0.5 },
  avatar: { 
    width: 36, 
    height: 36, 
    borderRadius: 18, 
    alignItems: 'center', 
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 1,
    elevation: 1
  },
  avatarText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  
  projectSection: {
    marginBottom: 20,
  },
  projectLabel: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
    paddingLeft: 2,
  },
  projectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    width: '100%',
  },
  projectBtnText: { fontSize: 13, fontWeight: '700', flex: 1 },
  
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  card: { width: '48%', borderRadius: 12, padding: 14, borderWidth: 1 },
  iconBox: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  cardValue: { fontSize: 26, fontWeight: '900', lineHeight: 30 },
  cardLabel: { fontSize: 10, marginTop: 4, fontWeight: '700', opacity: 0.8 },
  
  recentSection: {
    marginBottom: 20,
  },
  recentTitle: {
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
    paddingLeft: 2,
  },
  emptyRecent: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentList: {
    gap: 8,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  recentIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentCode: {
    fontSize: 13,
    fontWeight: '800',
  },
  recentDesc: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },

  footerInfo: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 20 },
  footerText: { fontSize: 10 },

  // Modal styles
  overlay: { flex: 1, justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%', borderWidth: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  modalTitle: { fontSize: 16, fontWeight: '900' },
  modalSub: { fontSize: 11, marginTop: 2 },
  closeBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  
  loaderContainer: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  loaderText: { marginTop: 12, fontSize: 12 },
  
  projectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  projectItemText: { fontSize: 13, fontWeight: '600' },
});

