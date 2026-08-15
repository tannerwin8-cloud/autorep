// src/screens/VehiclesScreen.tsx
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, RefreshControl, SafeAreaView, ActivityIndicator, ScrollView, Platform, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { getVehiclesApi, getMachinesApi } from '../lib/api';
import { useProject } from '../context/ProjectContext';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';

interface Vehicle { 
  id: string; 
  code: string; 
  name?: string; 
  model?: string; 
  status?: string; 
  current_hours?: number; 
  current_km?: number;
  maintenance_status?: string; 
  project_name?: string; 
  maintenance_interval?: number;
  next_maintenance_hours?: number;
}

const MAINT: Record<string, string> = { 'HOẠT ĐỘNG': '#34d399', 'SẮP ĐẾN HẠN': '#fbbf24', 'QUÁ HẠN': '#f87171' };

export default function VehiclesScreen() {
  const { currentProject } = useProject();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { theme, colors } = useTheme();
  
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [filtered, setFiltered] = useState<Vehicle[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('all');

  const getMaintStatus = (item: Vehicle) => {
    const maintenanceInterval = item.maintenance_interval || 500;
    const currentHours = Number(item.current_hours || 0);
    const lastMaint = Number((item as any).odo_gio_thuc_hien_bd ?? (item as any).last_maintenance_hours ?? 0);
    const nextDue = Number((item as any).odo_gio_bd_ke_tiep || item.next_maintenance_hours || (lastMaint > 0 ? (lastMaint + maintenanceInterval) : (Math.ceil((currentHours + 1) / maintenanceInterval) * maintenanceInterval)));
    
    const displayRemaining = nextDue > 0 
      ? (nextDue - currentHours) 
      : (((item as any).gio_con_lai !== null && (item as any).gio_con_lai !== undefined) ? Number((item as any).gio_con_lai) : null);

    const isOverdue = (displayRemaining !== null && displayRemaining <= 0);

    const isMaint = !isOverdue && (
        item.status === 'maintenance' ||
        (item as any).maintenance_status === 'ĐANG BẢO DƯỠNG' ||
        (displayRemaining !== null && displayRemaining > 0 && displayRemaining <= 50)
    );

    if (isOverdue) return 'overdue';
    if (isMaint) return 'maintenance';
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

  const fetchVehicles = async () => {
    try {
      const res = await getMachinesApi({ 
        limit: 1000,
        project: currentProject ? currentProject.name : undefined
      });
      let data: Vehicle[] = res?.data || res || [];
      setVehicles(data); 
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { fetchVehicles(); }, [currentProject]);

  // Bộ lọc kết hợp: Maintenance Status + Search query
  useEffect(() => {
    let data = vehicles;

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
  }, [search, vehicles, selectedStatus]);


  const renderItem = ({ item }: { item: Vehicle }) => {
    const st = STATUS[item.status || ''] || STATUS['active'];
    const maintenanceInterval = item.maintenance_interval || 500;
    const currentHours = Number(item.current_hours || 0);
    const lastMaint = Number((item as any).odo_gio_thuc_hien_bd ?? (item as any).last_maintenance_hours ?? 0);
    const nextDue = Number((item as any).odo_gio_bd_ke_tiep || item.next_maintenance_hours || (lastMaint > 0 ? (lastMaint + maintenanceInterval) : (Math.ceil((currentHours + 1) / maintenanceInterval) * maintenanceInterval)));
    
    const remaining = nextDue > 0 
      ? (nextDue - currentHours) 
      : (((item as any).gio_con_lai !== null && (item as any).gio_con_lai !== undefined) ? Number((item as any).gio_con_lai) : 0);
      
    const isOverdue = remaining <= 0;

    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => navigation.navigate('VehicleDetail', { vehicle: item })}
        style={[styles.card, { backgroundColor: colors.card, borderColor: isOverdue ? '#fca5a5' : colors.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 }]}
      >
        {/* Icon */}
        <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: isDark ? '#1e293b' : '#eff6ff', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
          <Ionicons name="car-outline" size={16} color="#3b82f6" />
        </View>

        {/* Code + Status */}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14, fontWeight: '900', color: colors.text }}>{item.code}</Text>
          <View style={[styles.badge, { backgroundColor: st.bg, marginLeft: 0, alignSelf: 'flex-start', marginTop: 3 }]}>
            <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
          </View>
        </View>

        {/* Hours stats — 1 hàng ngang */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>GIỜ MÁY</Text>
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>{currentHours.toLocaleString('vi')}h</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>CÒN LẠI</Text>
            <Text style={{ fontSize: 13, fontWeight: '900', color: isOverdue ? '#ef4444' : '#10b981' }}>
              {remaining > 0 ? `+${remaining}h` : `${remaining}h`}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };


  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Phương tiện</Text>
        <Text style={[styles.count, { color: colors.textMuted }]}>{filtered.length} xe</Text>
      </View>
      <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
        <TextInput style={[styles.searchInput, { color: colors.text }]} placeholder="Tìm mã xe, tên..." placeholderTextColor={colors.placeholder} value={search} onChangeText={setSearch} autoCorrect={false} />
        {search.length > 0 && <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></TouchableOpacity>}
      </View>

      {/* Horizontal Maintenance Status Filter Tabs */}
      <View style={{ marginBottom: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 6 }}>
        {[
          { id: 'all', label: 'TẤT CẢ', count: vehicles.length },
          { id: 'safe', label: 'AN TOÀN', count: vehicles.filter(m => getMaintStatus(m) === 'safe').length, activeColor: '#16a34a', activeBg: '#dcfce7' },
          { id: 'maintenance', label: 'BẢO DƯỠNG', count: vehicles.filter(m => getMaintStatus(m) === 'maintenance').length, activeColor: '#d97706', activeBg: '#fef9c3' },
          { id: 'overdue', label: 'QUÁ HẠN', count: vehicles.filter(m => getMaintStatus(m) === 'overdue').length, activeColor: '#dc2626', activeBg: '#fee2e2' },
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchVehicles(); }} tintColor="#3b82f6" />}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListEmptyComponent={<View style={styles.centered}><Ionicons name="car-outline" size={48} color={colors.border} /><Text style={[styles.emptyText, { color: colors.textMuted }]}>Không tìm thấy</Text></View>}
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
