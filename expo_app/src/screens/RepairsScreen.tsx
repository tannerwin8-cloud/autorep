// src/screens/RepairsScreen.tsx
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, RefreshControl, SafeAreaView, ActivityIndicator, Modal, ScrollView, Platform, StatusBar, Alert } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { getRepairsApi, updateRepairApi, searchWarehouseMaterialsApi, getSignersApi, getMaintenanceStandardsApi } from '../lib/api';




import { useProject } from '../context/ProjectContext';
import { useRoute } from '@react-navigation/native';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { useTheme } from '../context/ThemeContext';

interface MaterialItem {
  id?: string;
  material_name: string;
  material_code?: string;
  unit: string;
  quantity_requested: number;
  quantity_issued: number;
  quantity_returned: number;
  notes?: string;
}


interface Repair { 
  id: string; 
  ticket_number?: string; 
  status?: string; 
  type?: string; 
  description?: string; 
  odo_hours?: number; 
  request_date?: string; 
  created_at: string; 
  machine_code?: string; 
  operator_name?: string; 
  repair_team?: string;
  project_name?: string;
  completion_time?: string;
  team_leader?: string;
  warehouse_keeper?: string;
  materials?: MaterialItem[];

  machines?: { 
    name?: string; 
    project_name?: string; 
  }; 
}



const TYPE: Record<string, { label: string; color: string }> = {
  repair:      { label: 'Sửa chữa',  color: '#f87171' },
  maintenance: { label: 'Bảo dưỡng', color: '#34d399' },
};

const fmt = (d?: string) => { 
  if (!d) return '—'; 
  try { 
    return d ? format(new Date(d), 'dd/MM/yy', { locale: vi }) : '—'; 
  } catch { 
    return '—'; 
  } 
};

function Row({ label, value, colors }: { label: string; value: string; colors: any }) {
  return (
    <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 2 }}>{label}</Text>
      <Text style={{ fontSize: 14, color: colors.text, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

export default function RepairsScreen() {
  const { currentProject } = useProject();
  const route = useRoute<any>();
  const { theme, colors } = useTheme();

  const [repairs, setRepairs] = useState<Repair[]>([]);
  const [filtered, setFiltered] = useState<Repair[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Repair | null>(null);
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [dateRange, setDateRange] = useState('all');

  const [ticketInput, setTicketInput] = useState('');
  const [operatorInput, setOperatorInput] = useState('');
  const [odoInput, setOdoInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [teamInput, setTeamInput] = useState('');
  const [statusInput, setStatusInput] = useState('pending');
  const [typeInput, setTypeInput] = useState('repair');

  // Signers & Completion States
  const [signersList, setSignersList] = useState<any[]>([]);
  const [teamLeaderInput, setTeamLeaderInput] = useState('');
  const [warehouseKeeperInput, setWarehouseKeeperInput] = useState('');
  const [completedDateInput, setCompletedDateInput] = useState('');
  const [completedTimeInput, setCompletedTimeInput] = useState('');

  // Dropdown UI states
  const [choosingLeader, setChoosingLeader] = useState(false);
  const [choosingKeeper, setChoosingKeeper] = useState(false);

  // Materials & Tab States
  const [activeTab, setActiveTab] = useState<'request' | 'materials' | 'complete'>('request');
  const [materialsList, setMaterialsList] = useState<MaterialItem[]>([]);
  const [newMaterialName, setNewMaterialName] = useState('');
  const [newMaterialCode, setNewMaterialCode] = useState('');
  const [newMaterialUnit, setNewMaterialUnit] = useState('Cái');
  const [newMaterialQtyReq, setNewMaterialQtyReq] = useState('1');
  const [newMaterialQtyIss, setNewMaterialQtyIss] = useState('0');
  const [newMaterialQtyRet, setNewMaterialQtyRet] = useState('0');
  const [newMaterialNotes, setNewMaterialNotes] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Maintenance Standards States
  const [maintenanceStandards, setMaintenanceStandards] = useState<any[]>([]);



  const [savingTicket, setSavingTicket] = useState(false);

  const isDark = theme === 'dark';

  const STATUS: Record<string, { label: string; color: string; bg: string; icon: string }> = {
    pending:           { label: 'Chờ xử lý',  color: isDark ? '#fbbf24' : '#d97706', bg: isDark ? '#451a03' : '#fefbeb', icon: 'time' },
    approved:          { label: 'Đã duyệt',   color: isDark ? '#60a5fa' : '#2563eb', bg: isDark ? '#1e3a5f' : '#eff6ff', icon: 'checkmark-circle' },
    in_progress:       { label: 'Đang SC',    color: isDark ? '#a78bfa' : '#7c3aed', bg: isDark ? '#2e1065' : '#f5f3ff', icon: 'build' },
    completed:         { label: 'Hoàn thành', color: isDark ? '#34d399' : '#16a34a', bg: isDark ? '#064e3b' : '#f0fdf4', icon: 'checkmark-done-circle' },
    cancelled:         { label: 'Hủy',        color: isDark ? '#94a3b8' : '#475569', bg: isDark ? '#1e293b' : '#f1f5f9', icon: 'close-circle' },
    waiting_materials: { label: 'Chờ VT',     color: isDark ? '#f59e0b' : '#d97706', bg: isDark ? '#422006' : '#fffbeb', icon: 'cube' },
  };

  // Tải danh sách người ký khi component mount
  useEffect(() => {
    const loadSigners = async () => {
      try {
        const res = await getSignersApi();
        setSignersList(res.data || []);
      } catch (e) {
        console.error('Error loading signers:', e);
      }
    };
    loadSigners();
  }, []);

  // Tải định mức bảo dưỡng chuẩn của máy khi được chọn (khi ở chế độ Bảo dưỡng)
  useEffect(() => {
    if (selected?.machine_code && typeInput === 'maintenance') {
      const loadStandards = async () => {
        try {
          const res = await getMaintenanceStandardsApi(selected.machine_code);
          setMaintenanceStandards(res.data || []);
        } catch (e) {
          console.error('Error loading standards:', e);
        }
      };
      loadStandards();
    } else {
      setMaintenanceStandards([]);
    }
  }, [selected, typeInput]);

  // Reset tab khi đóng mở modal
  useEffect(() => {

    if (!selected) {
      setActiveTab('request');
    }
  }, [selected]);

  // Đồng bộ form khi selected thay đổi
  useEffect(() => {
    if (selected) {
      setTicketInput(selected.ticket_number || '');
      setOperatorInput(selected.operator_name || '');
      setOdoInput(selected.odo_hours ? String(selected.odo_hours) : '');
      setDescInput(selected.description || '');
      setTeamInput(selected.repair_team || '');
      setStatusInput(selected.status || 'pending');
      setTypeInput(selected.type || 'repair');
      setMaterialsList(selected.materials || []);

      // Đồng bộ ngày giờ hoàn thành
      const cTime = selected.completion_time ? new Date(selected.completion_time) : new Date();
      setCompletedDateInput(format(cTime, 'yyyy-MM-dd'));
      setCompletedTimeInput(format(cTime, 'HH:mm'));
      setTeamLeaderInput(selected.team_leader || '');
      setWarehouseKeeperInput(selected.warehouse_keeper || '');
    } else {
      setTicketInput('');
      setOperatorInput('');
      setOdoInput('');
      setDescInput('');
      setTeamInput('');
      setStatusInput('pending');
      setTypeInput('repair');
      setMaterialsList([]);
      setSuggestions([]);
      setCompletedDateInput('');
      setCompletedTimeInput('');
      setTeamLeaderInput('');
      setWarehouseKeeperInput('');
    }
  }, [selected]);



  const handleMaterialNameChange = async (text: string) => {
    setNewMaterialName(text);
    if (text.trim().length >= 2) {
      setLoadingSuggestions(true);
      try {
        const res = await searchWarehouseMaterialsApi(text);
        if (res.success && res.data) {
          setSuggestions(res.data);
        }
      } catch (err) {
        console.error('Fetch suggestions error:', err);
      } finally {
        setLoadingSuggestions(false);
      }
    } else {
      setSuggestions([]);
    }
  };

  const handleAddMaterialItem = () => {
    if (!newMaterialName.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tên vật tư');
      return;
    }
    const qtyReq = Number(newMaterialQtyReq) || 1;
    const qtyIss = Number(newMaterialQtyIss) || 0;
    const qtyRet = Number(newMaterialQtyRet) || 0;
    const newItem: MaterialItem = {
      material_name: newMaterialName.trim(),
      material_code: newMaterialCode.trim() || undefined,
      unit: newMaterialUnit.trim() || 'Cái',
      quantity_requested: qtyReq,
      quantity_issued: qtyIss,
      quantity_returned: qtyRet,
      notes: newMaterialNotes.trim() || undefined,
    };
    setMaterialsList([...materialsList, newItem]);
    setNewMaterialName('');
    setNewMaterialCode('');
    setNewMaterialUnit('Cái');
    setNewMaterialQtyReq('1');
    setNewMaterialQtyIss('0');
    setNewMaterialQtyRet('0');
    setNewMaterialNotes('');
    setSuggestions([]);
  };

  const handleAddIntervalItems = (hours: string) => {
    const items = maintenanceStandards.filter(s => s.interval_hours?.toString() === hours);
    if (items.length === 0) {
      Alert.alert('Thông báo', `Không tìm thấy vật tư cấu hình cho mức ${hours}H`);
      return;
    }
    const newItems: MaterialItem[] = items.map(it => ({
      material_name: it.part_name,
      material_code: it.part_code || undefined,
      unit: it.unit || 'Cái',
      quantity_requested: it.quantity || 1,
      quantity_issued: 0,
      quantity_returned: 0,
      notes: `Định mức ${hours}H`
    }));
    
    // Lọc trùng
    const filtered = newItems.filter(newItem => 
      !materialsList.some(existing => existing.material_name.toLowerCase() === newItem.material_name.toLowerCase())
    );
    
    if (filtered.length === 0) {
      Alert.alert('Thông báo', `Các vật tư của MỨC ${hours}H đã tồn tại trong danh sách.`);
      return;
    }
    
    setMaterialsList([...materialsList, ...filtered]);
    Alert.alert('Thành công', `Đã thêm ${filtered.length} vật tư định mức ${hours}H.`);
  };


  const handleRemoveMaterialItem = (index: number) => {
    const updated = [...materialsList];
    updated.splice(index, 1);
    setMaterialsList(updated);
  };


  const handleSaveAll = async (targetStatus?: string) => {
    if (!selected) return;
    setSavingTicket(true);
    try {
      const finalStatus = targetStatus || statusInput;
      const completionTime = completedDateInput 
        ? new Date(`${completedDateInput}T${completedTimeInput || '00:00'}:00`).toISOString() 
        : null;

      await updateRepairApi(selected.id, {
        ticket_number: ticketInput,
        status: finalStatus,
        odo_hours: odoInput ? Number(odoInput) : null,
        operator_name: operatorInput,
        description: descInput,
        repair_team: teamInput,
        type: typeInput,
        completion_time: completionTime,
        team_leader: teamLeaderInput || null,
        warehouse_keeper: warehouseKeeperInput || null,
        materials: materialsList,
      });

      Alert.alert('Thành công', 'Đã lưu thông tin phiếu sửa chữa.');

      const updatedFields = {
        ticket_number: ticketInput,
        status: finalStatus,
        odo_hours: odoInput ? Number(odoInput) : 0,
        operator_name: operatorInput,
        description: descInput,
        repair_team: teamInput,
        type: typeInput,
        completion_time: completionTime || undefined,
        team_leader: teamLeaderInput,
        warehouse_keeper: warehouseKeeperInput,
        materials: materialsList,
      };

      // Cập nhật local state
      const updated = repairs.map(r => r.id === selected.id ? { ...r, ...updatedFields } : r);
      setRepairs(updated);
      setSelected({ ...selected, ...updatedFields });
    } catch (e: any) {
      Alert.alert('Thất bại', e.message || 'Không thể lưu thông tin phiếu');
    } finally {
      setSavingTicket(false);
    }
  };




  // Đồng bộ status & ticket_number khi nhảy từ Dashboard sang
  useEffect(() => {
    if (route.params?.status) {
      setSelectedStatus(route.params.status);
    }
  }, [route.params?.status]);

  useEffect(() => {
    if (route.params?.ticket_number && repairs.length > 0) {
      const match = repairs.find(r => r.ticket_number === route.params.ticket_number);
      if (match) {
        setSelected(match);
      }
    }
  }, [route.params?.ticket_number, repairs]);


  const isProjectMatch = (nameA?: string, nameB?: string) => {
    if (!nameA || !nameB) return false;
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/g, '');
    return clean(nameA) === clean(nameB);
  };

  const fetchRepairs = async () => {
    try {
      const res = await getRepairsApi({ limit: 200 });
      let data: Repair[] = res?.data || res || [];
      
      // Lọc theo dự án hiện tại
      if (currentProject) {
        data = data.filter(r => 
          isProjectMatch(r.machines?.project_name, currentProject.name) || 
          isProjectMatch(r.project_name, currentProject.name)
        );
      }
      
      setRepairs(data); 
    } catch (e) { 
      console.error(e); 
    } finally { 
      setLoading(false); 
      setRefreshing(false); 
    }
  };

  useEffect(() => {
    fetchRepairs();
  }, [currentProject]);

  // Bộ lọc kết hợp: Status + Search + Date Range
  useEffect(() => {
    let data = repairs;

    if (selectedStatus !== 'all') {
      data = data.filter(r => r.status === selectedStatus);
    }

    const q = search.toLowerCase().trim();
    if (q) {
      data = data.filter(r =>
        (r.ticket_number || '').toLowerCase().includes(q) ||
        (r.machine_code || '').toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q)
      );
    }

    // Lọc theo khoảng ngày
    if (dateRange !== 'all') {
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      data = data.filter(r => {
        const dateStr = r.request_date || r.created_at;
        if (!dateStr) return false;
        const rDate = new Date(dateStr);
        rDate.setHours(0, 0, 0, 0);

        if (dateRange === 'today') {
          return rDate.getTime() === now.getTime();
        } else if (dateRange === 'yesterday') {
          const yesterday = new Date(now);
          yesterday.setDate(yesterday.getDate() - 1);
          return rDate.getTime() === yesterday.getTime();
        } else if (dateRange === '7days') {
          const limit = new Date(now);
          limit.setDate(limit.getDate() - 7);
          return rDate >= limit;
        } else if (dateRange === '30days') {
          const limit = new Date(now);
          limit.setDate(limit.getDate() - 30);
          return rDate >= limit;
        } else if (dateRange === 'thisMonth') {
          return rDate.getMonth() === now.getMonth() && rDate.getFullYear() === now.getFullYear();
        }
        return true;
      });
    }

    setFiltered(data);
  }, [search, repairs, selectedStatus, dateRange]);



  const renderItem = ({ item }: { item: Repair }) => {
    const st = STATUS[item.status || ''] || STATUS['pending'];
    const tp = TYPE[item.type || ''] || TYPE['repair'];
    return (
      <TouchableOpacity 
        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]} 
        onPress={() => setSelected(item)} 
        activeOpacity={0.8}
      >
        <View style={styles.cardTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[styles.ticketNum, { color: colors.text }]}>{item.machine_code || 'N/A'}</Text>
            <View style={{ borderWidth: 1, borderColor: tp.color + '55', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: tp.color }}>{tp.label}</Text>
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon as any} size={11} color={st.color} />
            <Text style={[styles.statusText, { color: st.color }]}> {st.label}</Text>
          </View>
        </View>

        {/* Dòng 2: ODO giờ */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Ionicons name="time-outline" size={13} color={colors.textMuted} />
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}> ODO: {Number(item.odo_hours || 0).toLocaleString('vi')} H</Text>
        </View>

        {/* Dòng 3: Nguyên nhân hư hỏng */}
        <Text style={[styles.desc, { color: isDark ? '#cbd5e1' : '#475569', marginBottom: 8 }]} numberOfLines={2}>{item.description || 'Không có mô tả'}</Text>

        {/* Dòng 4: Dưới cùng */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="document-text-outline" size={11} color={colors.textMuted} />
            <Text style={[styles.meta, { color: colors.textMuted, fontWeight: '700' }]}> {item.ticket_number || 'N/A'}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="calendar-outline" size={11} color={colors.textMuted} />
            <Text style={[styles.meta, { color: colors.textMuted }]}> {fmt(item.created_at || item.date)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };



  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Phiếu Sửa chữa</Text>
        <Text style={[styles.count, { color: colors.textMuted }]}>{filtered.length} phiếu</Text>
      </View>
      <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
        <TextInput style={[styles.searchInput, { color: colors.text }]} placeholder="Tìm số phiếu, mã máy..." placeholderTextColor={colors.placeholder} value={search} onChangeText={setSearch} autoCorrect={false} />
        {search.length > 0 && <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></TouchableOpacity>}
      </View>

      {/* Horizontal Status Filter Tabs */}
      <View style={{ marginBottom: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 8 }}>
        {[
          { id: 'all', label: 'Tất cả' },
          { id: 'pending', label: 'Chờ xử lý' },
          { id: 'completed', label: 'Hoàn thành' },
        ].map((tab) => {
          const isSelected = selectedStatus === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setSelectedStatus(tab.id)}
              style={[
                styles.tabBtn,
                { flex: 1, alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border },
                isSelected && { backgroundColor: colors.primary, borderColor: colors.primary }
              ]}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, { color: colors.textMuted }, isSelected && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Horizontal Date Range Filter Presets */}
      <View style={{ marginBottom: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, marginRight: 2 }}>Lọc ngày:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'today', label: 'Hôm nay' },
            { id: 'yesterday', label: 'Hôm qua' },
            { id: '7days', label: '7 ngày qua' },
            { id: '30days', label: '30 ngày qua' },
            { id: 'thisMonth', label: 'Tháng này' },
          ].map((tab) => {
            const isSelected = dateRange === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setDateRange(tab.id)}
                style={[
                  styles.dateTabBtn,
                  { backgroundColor: isSelected ? colors.primary : colors.card, borderColor: colors.border },
                ]}
                activeOpacity={0.8}
              >
                <Text style={[styles.dateTabText, { color: isSelected ? '#ffffff' : colors.text }]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>



      {loading ? (
        <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /><Text style={{ color: colors.textMuted, marginTop: 12 }}>Đang tải...</Text></View>
      ) : (
        <FlatList data={filtered} keyExtractor={i => i.id} renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchRepairs(); }} tintColor="#3b82f6" />}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListEmptyComponent={<View style={styles.centered}><Ionicons name="document-text-outline" size={48} color={colors.border} /><Text style={{ color: colors.textMuted, marginTop: 12 }}>Không tìm thấy phiếu nào</Text></View>}
        />
      )}

      {/* Detail Modal */}
      <Modal visible={!!selected} animationType="slide" transparent={false} onRequestClose={() => setSelected(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ? StatusBar.currentHeight + 8 : 35) : 0 }}>
          <View style={{ flex: 1, paddingHorizontal: 20 }}>
            {/* Header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 }}>
              <TouchableOpacity 
                onPress={() => setSelected(null)} 
                style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                activeOpacity={0.8}
              >
                <Ionicons name="arrow-back" size={22} color={colors.text} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text }}>{selected?.ticket_number || selected?.machine_code || 'Chi tiết phiếu'}</Text>
                <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{selected?.machines?.project_name || '—'} · {selected?.machines?.department || '—'}</Text>
              </View>

              {/* Nút Lưu trên Header */}
              <TouchableOpacity 
                onPress={() => handleSaveAll()} 
                disabled={savingTicket}
                style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: colors.primary }}
                activeOpacity={0.8}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>
                  {savingTicket ? '...' : 'Lưu'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Tab selector */}
            <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 16 }}>

              <TouchableOpacity 
                onPress={() => setActiveTab('request')} 
                style={{ flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: activeTab === 'request' ? colors.primary : 'transparent' }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: activeTab === 'request' ? colors.primary : colors.textMuted }}>YÊU CẦU</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={() => setActiveTab('materials')} 
                style={{ flex: 1.2, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: activeTab === 'materials' ? colors.primary : 'transparent' }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: activeTab === 'materials' ? colors.primary : colors.textMuted }}>VẬT TƯ ({materialsList.length})</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={() => setActiveTab('complete')} 
                style={{ flex: 1.2, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: activeTab === 'complete' ? colors.primary : 'transparent' }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: activeTab === 'complete' ? colors.primary : colors.textMuted }}>HOÀN THÀNH</Text>
              </TouchableOpacity>
            </View>


            {activeTab === 'request' && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Loại phiếu (Combobox Selector) */}
                <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>

                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 }}>Loại yêu cầu</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {Object.keys(TYPE).map((key) => {
                      const t = TYPE[key];
                      const isSelected = typeInput === key;
                      return (
                        <TouchableOpacity
                          key={key}
                          onPress={() => setTypeInput(key)}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: isSelected ? t.color : colors.border,
                            backgroundColor: isSelected ? `${t.color}15` : colors.card,
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '800', color: isSelected ? t.color : colors.textMuted }}>
                            {t.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Người vận hành */}
                <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 }}>Người vận hành</Text>
                  <TextInput
                    style={{ fontSize: 14, color: colors.text, fontWeight: '600', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                    placeholder="Chưa điền người vận hành..."
                    placeholderTextColor={colors.placeholder}
                    value={operatorInput}
                    onChangeText={setOperatorInput}
                  />
                </View>

                {/* Giờ máy (ODO) */}
                <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 }}>Giờ máy (ODO)</Text>
                  <TextInput
                    style={{ fontSize: 14, color: colors.text, fontWeight: '600', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                    placeholder="Chưa điền giờ máy..."
                    placeholderTextColor={colors.placeholder}
                    value={odoInput}
                    onChangeText={setOdoInput}
                    keyboardType="numeric"
                  />
                </View>

                {/* Nội dung yêu cầu / Nguyên nhân hư hỏng */}
                <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 }}>Nguyên nhân hư hỏng / Nội dung yêu cầu</Text>
                  <TextInput
                    style={{ fontSize: 14, color: colors.text, fontWeight: '600', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, minHeight: 64, textAlignVertical: 'top' }}
                    placeholder="Nhập mô tả chi tiết hư hỏng..."
                    placeholderTextColor={colors.placeholder}
                    value={descInput}
                    onChangeText={setDescInput}
                    multiline
                    numberOfLines={3}
                  />
                </View>


                {/* Nút Tiếp tục dưới cùng phần Yêu cầu */}
                <View style={{ marginTop: 24, marginBottom: 20 }}>
                  <TouchableOpacity
                    onPress={() => setActiveTab('materials')}
                    style={{
                      backgroundColor: colors.primary,
                      borderRadius: 12,
                      paddingVertical: 14,
                      alignItems: 'center',
                      flexDirection: 'row',
                      justifyContent: 'center',
                      gap: 8
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ color: '#fff', fontSize: 15, fontWeight: '900' }}>Tiếp tục: Thêm vật tư</Text>
                    <Ionicons name="arrow-forward" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}

            {activeTab === 'materials' && (
              <View style={{ flex: 1 }}>
                {/* Lấy vật tư từ định mức chuẩn (Chỉ hiển thị khi loại yêu cầu là Bảo dưỡng) */}
                {typeInput === 'maintenance' && (
                  <View style={{ padding: 14, borderRadius: 12, backgroundColor: isDark ? '#1e293b' : '#eff6ff', borderWidth: 1, borderColor: isDark ? '#334155' : '#bfdbfe', marginBottom: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                      <Ionicons name="time-outline" size={16} color={colors.primary} />
                      <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary, textTransform: 'uppercase', tracking: 0.5 }}>Lấy vật tư từ định mức chuẩn</Text>
                    </View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                      {(maintenanceStandards.length > 0 
                        ? Array.from(new Set(maintenanceStandards.map(s => s.interval_hours?.toString()))).filter(Boolean).sort((a,b) => (parseInt(a)||0) - (parseInt(b)||0))
                        : ['Theo tình trạng', '10', '50', '500', '2000', '4000', '40000']
                      ).map((hr) => (
                        <TouchableOpacity
                          key={hr}
                          onPress={() => handleAddIntervalItems(hr)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            paddingVertical: 6,
                            paddingHorizontal: 12,
                            borderRadius: 20,
                            borderWidth: 1,
                            borderColor: colors.primary,
                            backgroundColor: colors.card,
                          }}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="time-outline" size={13} color={colors.primary} />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                            MỨC {hr.toUpperCase().endsWith('H') ? hr : `${hr}H`}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Form thêm vật tư mới */}
                <View style={{ padding: 14, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, marginBottom: 16 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 10 }}>+ Thêm vật tư mới</Text>

                  {/* Tên vật tư */}
                  <View style={{ marginBottom: 10, zIndex: 100 }}>
                    <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', marginBottom: 4 }}>Tên vật tư (hoặc mã)</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <TextInput
                        style={{ flex: 1, fontSize: 13, color: colors.text, fontWeight: '600', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                        placeholder="Nhập tên hoặc mã..."
                        placeholderTextColor={colors.placeholder}
                        value={newMaterialName}
                        onChangeText={handleMaterialNameChange}
                      />
                      {loadingSuggestions && (
                        <ActivityIndicator size="small" color={colors.primary} style={{ position: 'absolute', right: 10 }} />
                      )}
                    </View>

                    {suggestions.length > 0 && (
                      <View style={{ 
                        position: 'absolute', 
                        top: 52, 
                        left: 0, 
                        right: 0, 
                        backgroundColor: colors.card, 
                        borderRadius: 8, 
                        borderWidth: 1, 
                        borderColor: colors.border, 
                        maxHeight: 180, 
                        zIndex: 999, 
                        shadowColor: '#000', 
                        shadowOffset: { width: 0, height: 2 }, 
                        shadowOpacity: 0.15, 
                        shadowRadius: 4, 
                        elevation: 5 
                      }}>
                        <ScrollView keyboardShouldPersistTaps="handled">
                          {suggestions.map((item, idx) => (
                            <TouchableOpacity
                              key={idx}
                              onPress={() => {
                                setNewMaterialName(item.name);
                                setNewMaterialCode(item.code || '');
                                setNewMaterialUnit(item.unit || 'Cái');
                                setSuggestions([]);
                              }}
                              style={{ 
                                paddingVertical: 10, 
                                paddingHorizontal: 12, 
                                borderBottomWidth: idx === suggestions.length - 1 ? 0 : 1, 
                                borderBottomColor: colors.border 
                              }}
                              activeOpacity={0.7}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>{item.name}</Text>
                              <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>Mã: {item.code || '—'} · Tồn: {item.current_stock || 0} {item.unit || 'Cái'}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    )}
                  </View>

                  {/* Mã vật tư & Đơn vị tính */}
                  <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                    <View style={{ flex: 1.5 }}>
                      <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', marginBottom: 4 }}>Mã vật tư (nếu có)</Text>
                      <TextInput
                        style={{ fontSize: 13, color: colors.text, fontWeight: '600', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                        placeholder="Mã..."
                        placeholderTextColor={colors.placeholder}
                        value={newMaterialCode}
                        onChangeText={setNewMaterialCode}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', marginBottom: 4 }}>Đơn vị</Text>
                      <TextInput
                        style={{ fontSize: 13, color: colors.text, fontWeight: '600', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                        placeholder="Cái"
                        placeholderTextColor={colors.placeholder}
                        value={newMaterialUnit}
                        onChangeText={setNewMaterialUnit}
                      />
                    </View>
                  </View>

                  {/* Đề nghị - Thực xuất - Thu hồi */}
                  <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', marginBottom: 4 }}>Đề nghị</Text>
                      <TextInput
                        style={{ fontSize: 13, color: colors.text, fontWeight: '600', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, textAlign: 'center' }}
                        placeholder="1"
                        placeholderTextColor={colors.placeholder}
                        value={newMaterialQtyReq}
                        onChangeText={setNewMaterialQtyReq}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 10, color: '#2563eb', fontWeight: '700', marginBottom: 4 }}>Thực xuất</Text>
                      <TextInput
                        style={{ fontSize: 13, color: '#2563eb', fontWeight: '800', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#bfdbfe', backgroundColor: '#f0f9ff', textAlign: 'center' }}
                        placeholder="0"
                        placeholderTextColor="#93c5fd"
                        value={newMaterialQtyIss}
                        onChangeText={setNewMaterialQtyIss}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 10, color: '#ea580c', fontWeight: '700', marginBottom: 4 }}>Thu hồi</Text>
                      <TextInput
                        style={{ fontSize: 13, color: '#ea580c', fontWeight: '800', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#fed7aa', backgroundColor: '#fff7ed', textAlign: 'center' }}
                        placeholder="0"
                        placeholderTextColor="#fdba74"
                        value={newMaterialQtyRet}
                        onChangeText={setNewMaterialQtyRet}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  {/* Ghi chú */}
                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', marginBottom: 4 }}>Ghi chú</Text>
                    <TextInput
                      style={{ fontSize: 13, color: colors.text, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                      placeholder="Ghi chú vật tư..."
                      placeholderTextColor={colors.placeholder}
                      value={newMaterialNotes}
                      onChangeText={setNewMaterialNotes}
                    />
                  </View>

                  {/* Nút thêm vật tư */}
                  <TouchableOpacity 
                    onPress={handleAddMaterialItem}
                    style={{ backgroundColor: colors.primary, borderRadius: 8, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ color: '#fff', fontSize: 13, fontWeight: '900' }}>THÊM VẬT TƯ</Text>
                  </TouchableOpacity>
                </View>

                {/* Danh sách vật tư hiện tại */}
                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 8, paddingLeft: 4 }}>Danh sách vật tư ({materialsList.length} mục)</Text>
                
                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                  {materialsList.length === 0 ? (
                    <View style={{ padding: 40, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="cube-outline" size={44} color={colors.border} />
                      <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 8 }}>Chưa có vật tư nào được thêm vào phiếu</Text>
                    </View>
                  ) : (
                    materialsList.map((item, idx) => (
                      <View 
                        key={idx} 
                        style={{ 
                          flexDirection: 'row', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          paddingVertical: 10, 
                          paddingHorizontal: 12, 
                          borderRadius: 10, 
                          borderWidth: 1, 
                          borderColor: colors.border, 
                          backgroundColor: colors.card,
                          marginBottom: 6 
                        }}
                      >
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>{item.material_name}</Text>
                          <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                            {item.material_code ? `Mã: ${item.material_code} · ` : ''}Đơn vị: {item.unit}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                            Đề nghị: <Text style={{ fontWeight: '700', color: colors.text }}>{item.quantity_requested || item.quantity || 1}</Text> · 
                            Thực xuất: <Text style={{ fontWeight: '700', color: '#2563eb' }}>{item.quantity_issued || 0}</Text> · 
                            Thu hồi: <Text style={{ fontWeight: '700', color: '#ea580c' }}>{item.quantity_returned || 0}</Text>
                          </Text>
                          {item.notes ? (
                            <Text style={{ fontSize: 10, color: colors.textMuted, fontStyle: 'italic', marginTop: 2 }}>Ghi chú: {item.notes}</Text>
                          ) : null}
                        </View>
                        <TouchableOpacity onPress={() => handleRemoveMaterialItem(idx)} style={{ padding: 6 }}>
                          <Ionicons name="trash-outline" size={18} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                    ))
                  )}
                </ScrollView>

                {/* Nút Tiếp tục dưới cùng phần Vật tư */}
                <View style={{ marginTop: 12, marginBottom: 20 }}>
                  <TouchableOpacity
                    onPress={() => setActiveTab('complete')}
                    style={{
                      backgroundColor: colors.primary,
                      borderRadius: 12,
                      paddingVertical: 14,
                      alignItems: 'center',
                      flexDirection: 'row',
                      justifyContent: 'center',
                      gap: 8
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ color: '#fff', fontSize: 15, fontWeight: '900' }}>Tiếp tục: Sang hoàn thành</Text>
                    <Ionicons name="arrow-forward" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            )}


            {activeTab === 'complete' && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Ngày & Giờ hoàn thành */}
                <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 }}>Ngày & Giờ hoàn thành</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1.5 }}>
                      <TextInput
                        style={{ fontSize: 14, color: colors.text, fontWeight: '600', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor={colors.placeholder}
                        value={completedDateInput}
                        onChangeText={setCompletedDateInput}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <TextInput
                        style={{ fontSize: 14, color: colors.text, fontWeight: '600', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                        placeholder="HH:MM"
                        placeholderTextColor={colors.placeholder}
                        value={completedTimeInput}
                        onChangeText={setCompletedTimeInput}
                      />
                    </View>
                  </View>
                </View>

                {/* Danh sách thợ thực hiện */}
                <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 }}>Danh sách thợ thực hiện</Text>
                  <TextInput
                    style={{ fontSize: 14, color: colors.text, fontWeight: '600', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}
                    placeholder="Nhập tên thợ hoặc danh sách thợ..."
                    placeholderTextColor={colors.placeholder}
                    value={teamInput}
                    onChangeText={setTeamInput}
                  />
                </View>

                {/* Tổ trưởng / Trưởng ca sửa chữa */}
                <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 }}>Tổ trưởng / Trưởng ca sửa chữa</Text>
                  <TouchableOpacity
                    onPress={() => setChoosingLeader(true)}
                    style={{ 
                      flexDirection: 'row', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      paddingVertical: 10, 
                      paddingHorizontal: 12, 
                      borderRadius: 8, 
                      borderWidth: 1, 
                      borderColor: colors.border, 
                      backgroundColor: colors.background 
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 14, color: teamLeaderInput ? colors.text : colors.placeholder, fontWeight: '600' }}>
                      {teamLeaderInput || 'Chọn tổ trưởng...'}
                    </Text>
                    <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {/* Thủ kho */}
                <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 16 }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 }}>Thủ kho</Text>
                  <TouchableOpacity
                    onPress={() => setChoosingKeeper(true)}
                    style={{ 
                      flexDirection: 'row', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      paddingVertical: 10, 
                      paddingHorizontal: 12, 
                      borderRadius: 8, 
                      borderWidth: 1, 
                      borderColor: colors.border, 
                      backgroundColor: colors.background 
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 14, color: warehouseKeeperInput ? colors.text : colors.placeholder, fontWeight: '600' }}>
                      {warehouseKeeperInput || 'Chọn thủ kho...'}
                    </Text>
                    <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {/* Nút lưu phiếu dưới cùng phần Hoàn thành */}
                <View style={{ marginTop: 12, marginBottom: 20 }}>
                  <TouchableOpacity
                    onPress={() => handleSaveAll('completed')}
                    disabled={savingTicket}
                    style={{
                      backgroundColor: '#10b981',
                      borderRadius: 12,
                      paddingVertical: 14,
                      alignItems: 'center',
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ color: '#fff', fontSize: 15, fontWeight: '900' }}>
                      {savingTicket ? 'Đang lưu...' : 'XÁC NHẬN HOÀN THÀNH'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Modal chọn Tổ trưởng */}
                <Modal visible={choosingLeader} transparent animationType="fade" onRequestClose={() => setChoosingLeader(false)}>
                  <TouchableOpacity 
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 }}
                    activeOpacity={1}
                    onPress={() => setChoosingLeader(false)}
                  >
                    <View style={{ width: '90%', maxHeight: '60%', backgroundColor: colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border }}>
                      <Text style={{ fontSize: 15, fontWeight: '900', color: colors.text, marginBottom: 12 }}>Chọn Tổ trưởng / Trưởng ca</Text>
                      <ScrollView keyboardShouldPersistTaps="handled">
                        {signersList
                          .filter(s => s.role?.toLowerCase().includes('tổ trưởng') || s.role?.toLowerCase().includes('trưởng ca'))
                          .map((s, idx) => (
                            <TouchableOpacity
                              key={idx}
                              style={{ paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
                              onPress={() => {
                                setTeamLeaderInput(s.name);
                                setChoosingLeader(false);
                              }}
                              activeOpacity={0.7}
                            >
                              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{s.name}</Text>
                              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{s.role} - {s.company_name || 'Chung'}</Text>
                            </TouchableOpacity>
                          ))}
                      </ScrollView>
                    </View>
                  </TouchableOpacity>
                </Modal>

                {/* Modal chọn Thủ kho */}
                <Modal visible={choosingKeeper} transparent animationType="fade" onRequestClose={() => setChoosingKeeper(false)}>
                  <TouchableOpacity 
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 }}
                    activeOpacity={1}
                    onPress={() => setChoosingKeeper(false)}
                  >
                    <View style={{ width: '90%', maxHeight: '60%', backgroundColor: colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border }}>
                      <Text style={{ fontSize: 15, fontWeight: '900', color: colors.text, marginBottom: 12 }}>Chọn Thủ kho</Text>
                      <ScrollView keyboardShouldPersistTaps="handled">
                        {signersList
                          .filter(s => s.role?.toLowerCase().includes('thủ kho'))
                          .map((s, idx) => (
                            <TouchableOpacity
                              key={idx}
                              style={{ paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
                              onPress={() => {
                                setWarehouseKeeperInput(s.name);
                                setChoosingKeeper(false);
                              }}
                              activeOpacity={0.7}
                            >
                              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{s.name}</Text>
                              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{s.role} - {s.company_name || 'Chung'}</Text>
                            </TouchableOpacity>
                          ))}
                      </ScrollView>
                    </View>
                  </TouchableOpacity>
                </Modal>
              </ScrollView>
            )}



          </View>
        </SafeAreaView>
      </Modal>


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
  card: { borderRadius: 12, padding: 12, borderWidth: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  ticketNum: { fontSize: 13, fontWeight: '900' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  statusText: { fontSize: 9, fontWeight: '800' },
  desc: { fontSize: 12, lineHeight: 16, marginBottom: 8 },
  meta: { fontSize: 10 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%', borderWidth: 1 },
  
  // Tab styles
  tabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  dateTabBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  dateTabText: {
    fontSize: 9,
    fontWeight: '700',
  },
  statusSelectBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusSelectText: {
    fontSize: 10,
    fontWeight: '700',
  },
});


