import React, { useEffect, useState } from 'react';
import {
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { VN_COLORS } from '../constants/theme';
import { VSAPatternCode } from '../core/vsa/VSAEngine';
import { LiveVSASignalItem, marketDataService } from '../services/MarketDataService';

const PATTERNS: ('ALL' | VSAPatternCode)[] = ['ALL', 'SC', 'NS', 'DT', 'TS', 'BC', 'UT', 'ND', 'UTAD'];

export const ScreenerScreen: React.FC<{
  navigation?: { navigate: (screen: string, params?: Record<string, unknown>) => void };
}> = ({ navigation }) => {
  const [items, setItems] = useState<LiveVSASignalItem[]>([]);
  const [selectedPattern, setSelectedPattern] = useState<'ALL' | VSAPatternCode>('ALL');

  useEffect(() => {
    marketDataService.getLiveVSASignals().then(setItems);
  }, []);

  const filtered = items.filter((it) =>
    selectedPattern === 'ALL' ? true : it.code === selectedPattern
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Bộ lọc VSA Thời gian thực</Text>
        <Text style={styles.subtitle}>Quét toàn sàn HOSE • HNX • UPCOM</Text>
      </View>

      <View style={styles.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {PATTERNS.map((code) => (
            <TouchableOpacity
              key={code}
              style={[styles.chip, selectedPattern === code && styles.chipActive]}
              onPress={() => setSelectedPattern(code)}
            >
              <Text style={[styles.chipText, selectedPattern === code && styles.chipTextActive]}>
                {code}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => `${item.symbol}-${item.code}`}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        renderItem={({ item }) => {
          const isSOS = item.category === 'SOS';
          const color = isSOS ? VN_COLORS.up : VN_COLORS.down;
          return (
            <TouchableOpacity
              style={styles.row}
              onPress={() => navigation?.navigate('Chart', { symbol: item.symbol })}
            >
              <View>
                <View style={styles.symbolLine}>
                  <Text style={styles.symbol}>{item.symbol}</Text>
                  <Text style={styles.exchange}>{item.exchange}</Text>
                  <View style={[styles.badge, { backgroundColor: `${color}28` }]}>
                    <Text style={[styles.badgeText, { color }]}>{item.code}</Text>
                  </View>
                </View>
                <Text style={styles.pattern}>{item.patternName}</Text>
                <Text style={styles.meta}>
                  Vol: {item.volumeRatio.toFixed(2)}x MA20 • RSI(14): {item.rsi14.toFixed(1)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.price}>{item.price.toFixed(2)}</Text>
                <Text style={[styles.pct, { color }]}>
                  {item.changePct >= 0 ? '+' : ''}
                  {item.changePct.toFixed(2)}%
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: VN_COLORS.bgPrimary },
  header: { padding: 14, borderBottomWidth: 1, borderBottomColor: VN_COLORS.border },
  title: { color: VN_COLORS.textPrimary, fontSize: 20, fontWeight: '800' },
  subtitle: { color: VN_COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  filterWrap: { paddingVertical: 10, paddingHorizontal: 14 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: VN_COLORS.bgCard,
    marginRight: 8,
    borderWidth: 1,
    borderColor: VN_COLORS.border,
  },
  chipActive: { backgroundColor: VN_COLORS.up, borderColor: VN_COLORS.up },
  chipText: { color: VN_COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#0B0E14' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: VN_COLORS.bgCard,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: VN_COLORS.border,
  },
  symbolLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  symbol: { color: VN_COLORS.textPrimary, fontSize: 16, fontWeight: '800' },
  exchange: { color: VN_COLORS.textSecondary, fontSize: 11 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  pattern: { color: VN_COLORS.textPrimary, fontSize: 13, marginTop: 4 },
  meta: { color: VN_COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  price: { color: VN_COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  pct: { fontSize: 12, fontWeight: '600', marginTop: 4 },
});
