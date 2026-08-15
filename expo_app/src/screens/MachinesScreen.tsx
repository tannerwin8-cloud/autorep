// src/screens/MachinesScreen.tsx
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, RefreshControl, SafeAreaView, ActivityIndicator, ScrollView, Platform, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { getMachinesApi } from '../lib/api';
import { useProject } from '../context/ProjectContext';
import { useRoute } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';

interface Machine { 
  id: string; 
  code: string; 
  name?: string; 
  model?: string; 
  status?: string; 
  current_hours?: number; 
  maintenance_status?: string; 
  project_name?: string; 
}

const MAINT: Record<string, string> = { 'HOẠT ĐỘNG': '#34d399', 'SẮP ĐẾN HẠN': '#fbbf24', 'QUÁ HẠN': '#f87171' };

export default function MachinesScreen() {
  const { currentProject } = useProject();
  const route = useRoute<any>();
  const { theme, colors } = useTheme();
  
  const [machines, setMachines] = useState<Machine[]>([]);
  const [filtered, setFiltered] = useState<Machine[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('all');

  const getMaintStatus = (item: Machine) => {
    const maintenanceInterval = 500;
    const currentHours = Number(item.current_hours || 0);
    const nextDue = (item as any).next_maintenance || Math.ceil((currentHours + 1) / maintenanceInterval) * maintenanceInterval;
    const remaining = nextDue - currentHours;
    if (remaining < 0) return 'overdue';
    if (remaining <= 100) return 'maintenance';
    return 'safe';
  };

  const isDark = theme === 'dark';

  const STATUS: Record<string, { label: string; color: string; bg: string }> = {
    active:   { label: 'Hoạt động', color: isDark ? '#34d399' : '#16a34a', bg: isDark ? '#064e3b' : '#f0fdf4' },
    inactive: { label: 'Ngừng HĐ', color: isDark ? '#f87171' : '#dc2626', bg: isDark ? '#450a0a' : '#fef2f2' },
    repair:   { label: 'Sửa chữa',  color: isDark ? '#fbbf24' : '#d97706', bg: isDark ? '#451a03' : '#fefbeb' },
    sold:     { label: 'Thanh lý',  color: isDark ? '#94a3b8' : '#475569', bg: isDark ? '#1e293b' : '#f1f5f9' },
  };

  // Đồng bộ status khi nhảy từ Dashboard sang
  useEffect(() => {
    if (route.params?.status) {
      setSelectedStatus(route.params.status);
    }
  }, [route.params?.status]);

  const fetchMachines = async () => {
    try {
      const res = await getMachinesApi({ 
        limit: 1000,
        project: currentProject ? currentProject.name : undefined
      });
      let data: Machine[] = res?.data || res || [];
      setMachines(data); 
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchMachines(); }, [currentProject]);

  // Bộ lọc kết hợp: Maintenance Status + Search query
  useEffect(() => {
    let data = machines;

    if (selectedStatus !== 'all') {
      data = data.filter(m => getMaintStatus(m) === selectedStatus);
    }

    const q = search.toLowerCase().trim();
    if (q) {
      data = data.filter(m => 
        m.code.toLowerCase().includes(q) || 
        (m.name || '').toLowerCase().includes(q) ||
        (m.model || '').toLowerCase().includes(q)
      );
    }

    setFiltered(data);
  }, [search, machines, selectedStatus]);


  const renderItem = ({ item }: { item: Machine }) => {
    const st = STATUS[item.status || ''] || STATUS['active'];
    const maintenanceInterval = 500;
    const currentHours = Number(item.current_hours || 0);
    // Use next_maintenance if present, otherwise calculate dynamic next due in 500h steps
    const nextDue = (item as any).next_maintenance || Math.ceil((currentHours + 1) / maintenanceInterval) * maintenanceInterval;
    const remaining = nextDue - currentHours;
    const isOverdue = remaining < 0;

    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: 'column', alignItems: 'stretch', padding: 14 }]}>
        {/* Top bar: Vehicle icon + maintenance state badge */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: isDark ? '#1e293b' : '#eff6ff', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="bus-outline" size={18} color="#3b82f6" />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {isOverdue ? (
              <View style={{ backgroundColor: isDark ? '#450a0a' : '#fef2f2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: isDark ? '#7f1d1d' : '#fca5a5' }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#ef4444' }}>QUÁ HẠN BẢO DƯỠNG</Text>
              </View>
            ) : (
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#10b981' }} />
            )}
            <View style={[styles.badge, { backgroundColor: st.bg, marginLeft: 0 }]}>
              <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
            </View>
          </View>
        </View>

        {/* Machine Code & Project Name */}
        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text }}>{item.code}</Text>
          <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>
            {item.project_name || item.name || 'Chưa phân công'}
          </Text>
        </View>

        {/* Statistics: Current hours and remaining hours */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
          <View>
            <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 }}>GIỜ MÁY</Text>
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text, marginTop: 2 }}>{currentHours.toLocaleString('vi')}h</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 }}>CÒN LẠI</Text>
            <Text style={{ fontSize: 16, fontWeight: '900', color: isOverdue ? '#ef4444' : '#10b981', marginTop: 2 }}>
              {remaining > 0 ? `+${remaining}h` : `${remaining}h`}
            </Text>
          </View>
        </View>

        {/* Footer: Interval & next due milestone */}
        <View style={{ paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 10, color: colors.textMuted }}>Chu kỳ: {maintenanceInterval}h</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="build-outline" size={11} color={colors.textMuted} />
            <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700' }}>Bảo dưỡng {nextDue}h</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Máy móc</Text>
        <Text style={[styles.count, { color: colors.textMuted }]}>{filtered.length} thiết bị</Text>
      </View>
      <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
        <TextInput style={[styles.searchInput, { color: colors.text }]} placeholder="Tìm mã máy, tên..." placeholderTextColor={colors.placeholder} value={search} onChangeText={setSearch} autoCorrect={false} />
        {search.length > 0 && <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></TouchableOpacity>}
      </View>

      {/* Horizontal Maintenance Status Filter Tabs */}
      <View style={{ marginBottom: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 6 }}>
        {[
          { id: 'all', label: 'TẤT CẢ', count: machines.length },
          { id: 'safe', label: 'AN TOÀN', count: machines.filter(m => getMaintStatus(m) === 'safe').length, activeColor: '#16a34a', activeBg: '#dcfce7' },
          { id: 'maintenance', label: 'BẢO DƯỠNG', count: machines.filter(m => getMaintStatus(m) === 'maintenance').length, activeColor: '#d97706', activeBg: '#fef9c3' },
          { id: 'overdue', label: 'QUÁ HẠN', count: machines.filter(m => getMaintStatus(m) === 'overdue').length, activeColor: '#dc2626', activeBg: '#fee2e2' },
        ].map((tab) => {
          const isSelected = selectedStatus === tab.id;
          const bgColor = isSelected ? (tab.activeBg || colors.primary) : colors.card;
          const textColor = isSelected ? (tab.activeColor || '#fff') : colors.textMuted;
          const borderColor = isSelected ? (tab.activeColor || colors.primary) : colors.border;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setSelectedStatus(tab.id)}
              style={[
                styles.tabBtn,
                { flex: 1, alignItems: 'center', backgroundColor: bgColor, borderColor: borderColor },
              ]}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, { color: textColor, fontWeight: '800' }]} numberOfLines={1}>
                {tab.label}
              </Text>
              <Text style={{ fontSize: 10, fontWeight: '900', color: textColor, marginTop: 1 }}>{tab.count}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /><Text style={[styles.loadingText, { color: colors.textMuted }]}>Đang tải...</Text></View>
      ) : (
        <FlatList data={filtered} keyExtractor={i => i.id} renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchMachines(); }} tintColor="#3b82f6" />}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListEmptyComponent={<View style={styles.centered}><Ionicons name="construct-outline" size={48} color={colors.border} /><Text style={[styles.emptyText, { color: colors.textMuted }]}>Không tìm thấy</Text></View>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { 
    flex: 1, 
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ? StatusBar.currentHeight + 8 : 35) : 0 
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },

  title: { fontSize: 20, fontWeight: '900', letterSpacing: -0.5 },
  count: { fontSize: 11, fontWeight: '700' },
  searchBox: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 8, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 13, fontWeight: '500' },
  card: { borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1 },
  cardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  codeBox: { borderRadius: 8, padding: 8, marginRight: 12, minWidth: 50, alignItems: 'center' },
  codeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  info: { flex: 1 },
  name: { fontSize: 13, fontWeight: '800' },
  model: { fontSize: 10, marginTop: 2 },
  hoursRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  hours: { fontSize: 9 },
  dot: { width: 5, height: 5, borderRadius: 2.5, marginLeft: 6 },
  badge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginLeft: 8 },
  badgeText: { fontSize: 9, fontWeight: '800' },
  
  // Tab styles
  tabBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  tabBtnActive: {},
  tabText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },

  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  loadingText: { marginTop: 12, fontSize: 13 },
  emptyText: { marginTop: 12, fontSize: 14 },
});
