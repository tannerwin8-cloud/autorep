// src/screens/MaintenanceGuideScreen.tsx
import { useEffect, useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  SafeAreaView, ActivityIndicator, Platform, StatusBar, ScrollView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { getMaintenanceStandardsApi, getVehiclesApi } from '../lib/api';

interface Standard {
  id: string;
  machine_code: string;
  task_name?: string;
  name?: string;
  interval_hours?: number;
  description?: string;
  parts?: string;
  category?: string;
  part_code?: string;
  donaldson_code?: string;
  unit?: string;
  quantity?: number;
}

export default function MaintenanceGuideScreen() {
  const navigation = useNavigation<any>();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const route = useRoute<any>();
  const initialCode = route.params?.vehicleCode || '';

  const [filtered, setFiltered] = useState<Standard[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedInterval, setSelectedInterval] = useState<number | null>(null);
  const [lastSearched, setLastSearched] = useState('');
  
  // Autocomplete search state
  const [searchQuery, setSearchQuery] = useState(initialCode);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isSearchingVehicles, setIsSearchingVehicles] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Accordion state
  const [collapsedIntervals, setCollapsedIntervals] = useState<Set<number>>(new Set());

  // Fetch standards logic
  const fetchStandards = async (code: string, knownModel?: string) => {
    if (!code.trim()) {
      setFiltered([]);
      setLastSearched('');
      return;
    }
    try {
      setLoading(true);
      setShowSuggestions(false);
      const codeUpper = code.trim().toUpperCase();

      let modelStr = knownModel || '';
      // If we don't know the model, fetch it
      if (!modelStr) {
        try {
          const vRes = await getVehiclesApi({ search: codeUpper });
          if (vRes?.data?.length > 0) {
             modelStr = vRes.data[0].model || '';
          }
        } catch (err) {
          console.log('Cannot fetch vehicle for model', err);
        }
      }

      const res = await getMaintenanceStandardsApi(codeUpper, modelStr);
      const data: Standard[] = res?.data || [];
      setFiltered(data);
      setLastSearched(codeUpper);
    } catch (e) {
      console.error(e);
      setFiltered([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      fetchStandards(initialCode);
    }
  }, [initialCode]);

  // Autocomplete fetch effect
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const fetchSugg = async () => {
      try {
        setIsSearchingVehicles(true);
        const res = await getVehiclesApi({ search: searchQuery });
        setSuggestions(res?.data || []);
      } catch (err) {
        console.log(err);
      } finally {
        setIsSearchingVehicles(false);
      }
    };
    const timer = setTimeout(fetchSugg, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectSuggestion = (vehicle: any) => {
    setSearchQuery(vehicle.code);
    setShowSuggestions(false);
    fetchStandards(vehicle.code, vehicle.model);
  };

  // Grouping logic
  const intervals = [...new Set(filtered.map(s => s.interval_hours).filter(Boolean))].sort((a, b) => (a! - b!)) as number[];
  
  const groupedData = useMemo(() => {
    let activeIntervals = intervals;
    if (selectedInterval !== null) {
      activeIntervals = [selectedInterval];
    }
    
    return activeIntervals.map(interval => ({
      interval,
      items: filtered.filter(s => s.interval_hours === interval)
    }));
  }, [intervals, filtered, selectedInterval]);

  const toggleCollapse = (interval: number) => {
    setCollapsedIntervals(prev => {
      const newSet = new Set(prev);
      if (newSet.has(interval)) {
        newSet.delete(interval);
      } else {
        newSet.add(interval);
      }
      return newSet;
    });
  };

  const renderItemCard = (item: Standard, index: number) => {
    // Map web app names if available
    const itemName = (item as any).part_name || item.task_name || 'Hạng mục bảo dưỡng';
    const partCode = item.part_code || item.donaldson_code || '';
    const quantity = item.quantity || 1;
    const unit = item.unit || 'Cái';

    return (
      <View key={item.id} style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {/* Index */}
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, width: 20, textAlign: 'center' }}>
            {index < 9 ? `0${index + 1}` : index + 1}
          </Text>

          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: partCode ? 4 : 0 }}>
                {itemName}
              </Text>
              
              {!!partCode && (
                <View style={{ alignSelf: 'flex-start', backgroundColor: isDark ? '#1e293b' : '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: isDark ? '#94a3b8' : '#475569' }}>
                    {partCode}
                  </Text>
                </View>
              )}
            </View>

            {/* Quantity & Unit (Right side) */}
            <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{quantity}</Text>
                <Text style={{ fontSize: 10, fontWeight: '700', color: '#3b82f6', marginTop: 2, marginLeft: 3 }}>
                  {unit.toUpperCase()}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderGroup = ({ item }: { item: { interval: number, items: Standard[] } }) => {
    const isCollapsed = collapsedIntervals.has(item.interval);
    
    return (
      <View style={{ marginBottom: 16 }}>
        <TouchableOpacity 
          activeOpacity={0.7}
          onPress={() => toggleCollapse(item.interval)}
          style={[styles.groupHeader, { backgroundColor: isDark ? '#1e3a5f' : '#eff6ff' }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.collapseIcon, { backgroundColor: '#fff' }]}>
              <Ionicons name={isCollapsed ? "chevron-forward" : "chevron-down"} size={14} color="#3b82f6" />
            </View>
            <Text style={{ fontSize: 14, fontWeight: '900', color: '#1e3a8a' }}>
              MỨC {item.interval} GIỜ
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#3b82f6' }}>
              {item.items.length} HẠNG MỤC
            </Text>
          </View>
        </TouchableOpacity>

        {!isCollapsed && (
          <View style={{ marginTop: 8 }}>
            {item.items.map((std, idx) => renderItemCard(std, idx))}
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 17, fontWeight: '900', color: colors.text }}>Hướng dẫn Bảo dưỡng</Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
            {lastSearched ? `Mã TS: ${lastSearched} • ${filtered.length} hạng mục` : 'Tra cứu danh mục vật tư'}
          </Text>
        </View>
      </View>

      {/* Autocomplete Search Area */}
      <View style={{ zIndex: 10, padding: 16, paddingBottom: 8 }}>
        <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: showSuggestions ? colors.primary : colors.border }]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} style={{ marginRight: 10 }} />
          <TextInput
            style={{ flex: 1, color: colors.text, fontSize: 14, height: 40 }}
            placeholder="Tìm kiếm mã thiết bị..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setShowSuggestions(true);
            }}
            onSubmitEditing={() => {
              setShowSuggestions(false);
              fetchStandards(searchQuery);
            }}
            onFocus={() => setShowSuggestions(true)}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchQuery(''); setShowSuggestions(false); setFiltered([]); setLastSearched(''); }}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Dropdown Suggestions */}
        {showSuggestions && (searchQuery.length >= 2) && (
          <View style={[styles.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {isSearchingVehicles ? (
              <View style={{ padding: 16, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : suggestions.length > 0 ? (
              <ScrollView style={{ maxHeight: 250 }} keyboardShouldPersistTaps="handled">
                {suggestions.map((veh, idx) => (
                  <TouchableOpacity
                    key={veh.id || idx}
                    style={[styles.suggestionItem, { borderBottomColor: colors.border }]}
                    onPress={() => handleSelectSuggestion(veh)}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>
                      {veh.code}
                    </Text>
                    {veh.model && (
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                        {veh.model}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <View style={{ padding: 16, alignItems: 'center' }}>
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>Không tìm thấy thiết bị</Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Interval Filter Chips */}
      {intervals.length > 0 && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 12, zIndex: 1 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {[null, ...intervals].map(item => {
              const isActive = selectedInterval === item;
              return (
                <TouchableOpacity
                  key={String(item ?? 'all')}
                  onPress={() => setSelectedInterval(item)}
                  style={[styles.chip, {
                    backgroundColor: isActive ? colors.primary : colors.card,
                    borderColor: isActive ? colors.primary : colors.border,
                  }]}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: isActive ? '#fff' : colors.text }}>
                    {item === null ? 'Tất cả' : `Mức ${item}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* List content */}
      <View style={{ flex: 1, zIndex: 1 }}>
        {loading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ color: colors.textMuted, marginTop: 12, fontSize: 13 }}>Đang tải tiêu chuẩn...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 }}>
            <Ionicons name="build-outline" size={56} color={colors.border} />
            <Text style={{ color: colors.textMuted, fontSize: 14, marginTop: 16, textAlign: 'center', lineHeight: 22 }}>
              {lastSearched ? `Không có dữ liệu bảo dưỡng cho mã ${lastSearched}` : 'Tìm kiếm và chọn một mã thiết bị để tra cứu vật tư bảo dưỡng'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={groupedData}
            keyExtractor={(item) => String(item.interval)}
            renderItem={renderGroup}
            contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  dropdown: {
    position: 'absolute',
    top: 66,
    left: 16,
    right: 16,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  suggestionItem: {
    padding: 14,
    borderBottomWidth: 1,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  collapseIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  itemCard: {
    borderBottomWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginHorizontal: 8,
  }
});
