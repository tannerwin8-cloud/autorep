// src/screens/VehicleDetailScreen.tsx
import { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, TextInput, Alert,
  Platform, StatusBar, Linking, KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { getVehicleLogsApi, updateVehicleHoursApi, getMaintenanceStandardsApi } from '../lib/api';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';

interface Log {
  id: string;
  ticket_number?: string;
  description?: string;
  type?: string;
  status?: string;
  odo_hours?: number;
  date?: string;
  created_at?: string;
}

const LOG_TABS = [
  { id: 'all', label: 'TẤT CẢ' },
  { id: 'maintenance', label: 'CHI TIẾT BẢO DƯỠNG' },
  { id: 'repair', label: 'CHI TIẾT SỬA CHỮA' },
];

export default function VehicleDetailScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const vehicle = route.params?.vehicle;

  const [logs, setLogs] = useState<Log[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<Log[]>([]);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [newHours, setNewHours] = useState('');
  const [saving, setSaving] = useState(false);
  const [forceUpdate, setForceUpdate] = useState(false);
  const [standards, setStandards] = useState<any[]>([]);
  const [loadingStandards, setLoadingStandards] = useState(false);

  const currentHours = Number(vehicle?.current_hours || 0);
  const maintenanceInterval = vehicle?.maintenance_interval || 500;
  const nextDue = vehicle?.next_maintenance_hours ||
    Math.ceil((currentHours + 1) / maintenanceInterval) * maintenanceInterval;
  const remaining = nextDue - currentHours;
  const isOverdue = remaining < 0;

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await getVehicleLogsApi(vehicle.code, { limit: 100 });
      const data: Log[] = res?.data || res || [];
      setLogs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    fetchLogs();
    fetchStandards();
  }, []);

  const fetchStandards = async () => {
    try {
      setLoadingStandards(true);
      const res = await getMaintenanceStandardsApi(vehicle.code, vehicle.model);
      setStandards(res?.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingStandards(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'all') {
      setFilteredLogs(logs);
    } else {
      setFilteredLogs(logs.filter(l => l.type === activeTab));
    }
  }, [activeTab, logs]);

  const handleUpdateHours = async () => {
    const h = parseFloat(newHours);
    if (isNaN(h) || h <= 0) {
      Alert.alert('Lỗi', 'Vui lòng nhập số giờ hợp lệ');
      return;
    }
    setSaving(true);
    try {
      await updateVehicleHoursApi(vehicle.id, vehicle.code, h, forceUpdate);
      Alert.alert('Thành công', `Đã cập nhật giờ máy thành ${h}h`);
      setNewHours('');
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Lỗi', e.message);
    } finally {
      setSaving(false);
    }
  };

  const STATUS_COLORS: Record<string, { label: string; color: string; bg: string }> = {
    pending:     { label: 'Chờ duyệt',  color: '#d97706', bg: isDark ? '#451a03' : '#fef9c3' },
    in_progress: { label: 'Đang làm',   color: '#3b82f6', bg: isDark ? '#1e3a5f' : '#eff6ff' },
    completed:   { label: 'Hoàn thành', color: '#10b981', bg: isDark ? '#064e3b' : '#f0fdf4' },
    cancelled:   { label: 'Hủy',        color: '#6b7280', bg: isDark ? '#1e293b' : '#f1f5f9' },
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerCode, { color: colors.text }]}>{vehicle?.code}</Text>
            <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
              {vehicle?.project_name || vehicle?.name || 'Chưa phân công'}
            </Text>
          </View>
          <View style={[
            styles.statusBadge,
            { backgroundColor: isOverdue ? '#fef2f2' : '#f0fdf4' }
          ]}>
            <Text style={{ fontSize: 9, fontWeight: '800', color: isOverdue ? '#ef4444' : '#10b981' }}>
              {isOverdue ? 'QUÁ HẠN' : 'AN TOÀN'}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {/* GIỜ HOẠT ĐỘNG HIỆN TẠI */}
          <View style={[styles.hoursSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.hoursSectionLabel, { color: colors.textMuted }]}>GIỜ HOẠT ĐỘNG HIỆN TẠI</Text>
            <Text style={[styles.hoursBig, { color: colors.primary }]}>{currentHours.toLocaleString('vi')}h</Text>

            <View style={styles.hoursRow}>
              <View style={styles.hoursStat}>
                <Text style={[styles.hoursStatLabel, { color: colors.textMuted }]}>CÒN LẠI</Text>
                <Text style={[styles.hoursStatValue, { color: isOverdue ? '#ef4444' : '#10b981' }]}>
                  {remaining > 0 ? `+${remaining}h` : `${remaining}h`}
                </Text>
              </View>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.hoursStat}>
                <Text style={[styles.hoursStatLabel, { color: colors.textMuted }]}>MỐC TIẾP THEO</Text>
                <Text style={[styles.hoursStatValue, { color: colors.text }]}>{nextDue}h</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.hoursStat}>
                <Text style={[styles.hoursStatLabel, { color: colors.textMuted }]}>CHU KỲ</Text>
                <Text style={[styles.hoursStatValue, { color: colors.text }]}>{maintenanceInterval}h</Text>
              </View>
            </View>
          </View>

          {/* CẬP NHẬT GIỜ MÁY */}
          <View style={[styles.updateSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.updateTitle, { color: colors.text }]}>Cập nhật Giờ máy</Text>
            <View style={styles.updateRow}>
              <TextInput
                style={[styles.updateInput, {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                }]}
                placeholder="Nhập giờ mới..."
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={newHours}
                onChangeText={setNewHours}
              />
              <TouchableOpacity
                onPress={handleUpdateHours}
                disabled={saving}
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              >
                {saving
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Ionicons name="save-outline" size={18} color="#fff" />
                }
              </TouchableOpacity>
            </View>
            {/* Checkbox: Thay đồng hồ giờ */}
            <TouchableOpacity
              onPress={() => setForceUpdate(v => !v)}
              activeOpacity={0.7}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}
            >
              <View style={[{
                width: 18, height: 18, borderRadius: 4, borderWidth: 1.5,
                alignItems: 'center', justifyContent: 'center',
                borderColor: forceUpdate ? colors.primary : colors.border,
                backgroundColor: forceUpdate ? colors.primary : 'transparent',
              }]}>
                {forceUpdate && <Ionicons name="checkmark" size={12} color="#fff" />}
              </View>
              <Text style={{ fontSize: 12, fontWeight: '700', color: forceUpdate ? colors.primary : colors.textMuted }}>
                Thay đồng hồ giờ / Sửa sai số liệu
              </Text>
            </TouchableOpacity>
          </View>

          {/* HƯỚNG DẪN BẢO DƯỠNG — Link */}
          <TouchableOpacity 
            activeOpacity={0.7}
            onPress={() => navigation.navigate('MaintenanceGuide', { vehicleCode: vehicle?.code })}
            style={[styles.logsSection, { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 12, padding: 0 }]}
          >
            <View style={[styles.logsHeader, { borderBottomWidth: 0, paddingVertical: 14 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: '#10b98115', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="book-outline" size={18} color="#10b981" />
                </View>
                <Text style={[styles.logsSectionTitle, { color: colors.text, fontSize: 14 }]}>Hướng dẫn Bảo dưỡng</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          {/* NHẬT KÝ BẢO DƯỠNG */}
          <View style={[styles.logsSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.logsHeader, { borderBottomColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="construct-outline" size={14} color={colors.textMuted} />
                <Text style={[styles.logsSectionTitle, { color: colors.text }]}>Nhật ký Bảo dưỡng</Text>
              </View>
            </View>

            {/* Tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {LOG_TABS.map(tab => {
                  const isActive = activeTab === tab.id;
                  return (
                    <TouchableOpacity
                      key={tab.id}
                      onPress={() => setActiveTab(tab.id)}
                      style={[styles.logTab, {
                        backgroundColor: isActive ? colors.primary : 'transparent',
                        borderColor: isActive ? colors.primary : colors.border,
                      }]}
                    >
                      <Text style={[styles.logTabText, { color: isActive ? '#fff' : colors.textMuted }]}>
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            {/* Log list */}
            {loading ? (
              <View style={styles.logLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : filteredLogs.length === 0 ? (
              <View style={styles.logEmpty}>
                <Ionicons name="document-text-outline" size={32} color={colors.border} />
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 8 }}>Chưa có nhật ký</Text>
              </View>
            ) : (
              <View style={{ padding: 12, gap: 8 }}>
                {filteredLogs.map(log => {
                  const st = STATUS_COLORS[log.status || ''] || STATUS_COLORS['pending'];
                  const isMaint = log.type === 'maintenance';
                  const dateStr = log.date || log.created_at;
                  return (
                    <View key={log.id} style={[styles.logItem, { borderColor: colors.border, backgroundColor: colors.background }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View style={[styles.logIcon, { backgroundColor: isMaint ? '#8b5cf615' : '#3b82f615' }]}>
                            <Ionicons
                              name={isMaint ? 'settings-outline' : 'construct-outline'}
                              size={12}
                              color={isMaint ? '#8b5cf6' : '#3b82f6'}
                            />
                          </View>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                            {log.ticket_number || log.id.slice(0, 8)}
                          </Text>
                        </View>
                        <View style={[styles.logBadge, { backgroundColor: st.bg }]}>
                          <Text style={{ fontSize: 8, fontWeight: '800', color: st.color }}>{st.label}</Text>
                        </View>
                      </View>

                      <Text style={{ fontSize: 11, color: colors.textMuted }} numberOfLines={2}>
                        {log.description || 'Không có mô tả'}
                      </Text>

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                        <Text style={{ fontSize: 10, color: colors.primary, fontWeight: '700' }}>
                          ODO: {log.odo_hours || 0}h
                        </Text>
                        <Text style={{ fontSize: 10, color: colors.textMuted }}>
                          {dateStr ? format(new Date(dateStr), 'dd/MM/yyyy', { locale: vi }) : ''}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 8 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  headerCode: { fontSize: 17, fontWeight: '900', letterSpacing: -0.5 },
  headerSub: { fontSize: 11, marginTop: 1 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },

  hoursSection: {
    margin: 16,
    borderRadius: 14,
    borderWidth: 1,
    padding: 20,
  },
  hoursSectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  hoursBig: {
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1,
    marginBottom: 20,
  },
  hoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hoursStat: { flex: 1, alignItems: 'center' },
  hoursStatLabel: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  hoursStatValue: { fontSize: 16, fontWeight: '900' },
  divider: { width: 1, height: 36 },

  updateSection: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  updateTitle: { fontSize: 13, fontWeight: '800', marginBottom: 12 },
  updateRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  updateInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  logsSection: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  logsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  logsSectionTitle: { fontSize: 13, fontWeight: '800' },
  logTab: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  logTabText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  logLoader: { alignItems: 'center', paddingVertical: 24 },
  logEmpty: { alignItems: 'center', paddingVertical: 32 },
  logItem: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
  },
  logIcon: { width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  logBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },

  guideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
  },
  guideBtnText: { fontSize: 13, fontWeight: '700' },
});
