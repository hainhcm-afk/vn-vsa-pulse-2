import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { VN_COLORS, getVNPriceColor } from '../constants/theme';
import {
  MarketIndexSnapshot,
  HeatmapStock,
  LiveVSASignalItem,
  marketDataService,
} from '../services/MarketDataService';

interface MarketScreenProps {
  navigation?: { navigate: (screen: string, params?: Record<string, unknown>) => void };
}

export const MarketScreen: React.FC<MarketScreenProps> = ({ navigation }) => {
  const [indices, setIndices] = useState<MarketIndexSnapshot[]>([]);
  const [heatmap, setHeatmap] = useState<HeatmapStock[]>([]);
  const [vsaFeed, setVsaFeed] = useState<LiveVSASignalItem[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'SOS' | 'SOW'>('ALL');

  useEffect(() => {
    const unsubIndices = marketDataService.subscribeIndices(setIndices);
    marketDataService.getHeatmapSnapshot().then(setHeatmap);
    marketDataService.getLiveVSASignals().then(setVsaFeed);
    return () => unsubIndices();
  }, []);

  const vnIndex = indices.find((i) => i.code === 'VN-INDEX');
  const filteredSignals = vsaFeed.filter((item) =>
    filter === 'ALL' ? true : item.category === filter
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.screenTitle}>VN-VSA Pulse</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.indexRow}>
          {indices.map((idx) => {
            const color = getVNPriceColor(idx.value, idx.refValue);
            return (
              <View key={idx.code} style={styles.indexCard}>
                <Text style={styles.indexName}>{idx.code}</Text>
                <Text style={[styles.indexValue, { color }]}>{idx.value.toFixed(2)}</Text>
                <Text style={[styles.indexChange, { color }]}>
                  {idx.change >= 0 ? '+' : ''}
                  {idx.change.toFixed(2)} ({idx.changePct >= 0 ? '+' : ''}
                  {idx.changePct.toFixed(2)}%)
                </Text>
                <Text style={styles.indexMeta}>GTGD: {idx.totalValueBil.toFixed(0)} tỷ</Text>
              </View>
            );
          })}
        </ScrollView>

        {vnIndex && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Độ rộng & Khối ngoại (HOSE)</Text>
            <View style={styles.breadthBar}>
              <View style={{ flex: vnIndex.advancers, backgroundColor: VN_COLORS.up }} />
              <View style={{ flex: vnIndex.unchanged, backgroundColor: VN_COLORS.ref }} />
              <View style={{ flex: vnIndex.decliners, backgroundColor: VN_COLORS.down }} />
            </View>
            <View style={styles.breadthLabels}>
              <Text style={{ color: VN_COLORS.up, fontSize: 12 }}>Tăng: {vnIndex.advancers}</Text>
              <Text style={{ color: VN_COLORS.ref, fontSize: 12 }}>Đứng: {vnIndex.unchanged}</Text>
              <Text style={{ color: VN_COLORS.down, fontSize: 12 }}>Giảm: {vnIndex.decliners}</Text>
            </View>
            <View style={styles.foreignRow}>
              <Text style={styles.foreignLabel}>Khối ngoại ròng:</Text>
              <Text
                style={[
                  styles.foreignValue,
                  { color: vnIndex.foreignNetBil >= 0 ? VN_COLORS.up : VN_COLORS.down },
                ]}
              >
                {vnIndex.foreignNetBil >= 0 ? '+' : ''}
                {vnIndex.foreignNetBil.toFixed(1)} tỷ VND
              </Text>
            </View>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Bản đồ nhiệt dòng tiền (VN30)</Text>
          <View style={styles.heatmapGrid}>
            {heatmap.map((stock) => {
              const bg = getVNPriceColor(
                stock.price,
                stock.refPrice,
                stock.ceilingPrice,
                stock.floorPrice
              );
              return (
                <TouchableOpacity
                  key={stock.symbol}
                  style={[styles.heatTile, { backgroundColor: `${bg}26`, borderColor: bg }]}
                  onPress={() => navigation?.navigate('Chart', { symbol: stock.symbol })}
                >
                  <Text style={styles.heatSymbol}>{stock.symbol}</Text>
                  <Text style={[styles.heatPct, { color: bg }]}>
                    {stock.changePct >= 0 ? '+' : ''}
                    {stock.changePct.toFixed(1)}%
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.vsaHeader}>
            <Text style={styles.sectionTitle}>Tín hiệu VSA nổi bật</Text>
            <View style={styles.filterRow}>
              {(['ALL', 'SOS', 'SOW'] as const).map((f) => (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterChip, filter === f && styles.filterChipActive]}
                  onPress={() => setFilter(f)}
                >
                  <Text style={styles.filterText}>{f}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {filteredSignals.map((item) => {
            const isSOS = item.category === 'SOS';
            const badgeColor = isSOS ? VN_COLORS.up : VN_COLORS.down;
            return (
              <TouchableOpacity
                key={`${item.symbol}-${item.code}`}
                style={styles.signalRow}
                onPress={() => navigation?.navigate('Chart', { symbol: item.symbol })}
              >
                <View>
                  <View style={styles.signalSymbolRow}>
                    <Text style={styles.signalSymbol}>{item.symbol}</Text>
                    <View style={[styles.vsaBadge, { backgroundColor: `${badgeColor}28` }]}>
                      <Text style={[styles.vsaBadgeText, { color: badgeColor }]}>{item.code}</Text>
                    </View>
                  </View>
                  <Text style={styles.signalSub}>
                    {item.patternName} • Vol {item.volumeRatio.toFixed(1)}x MA20
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.signalPrice}>{item.price.toFixed(2)}</Text>
                  <Text style={[styles.signalPct, { color: badgeColor }]}>
                    {item.changePct >= 0 ? '+' : ''}
                    {item.changePct.toFixed(2)}%
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: VN_COLORS.bgPrimary },
  scrollContent: { padding: 14, gap: 14 },
  screenTitle: { color: VN_COLORS.textPrimary, fontSize: 22, fontWeight: '800' },
  indexRow: { flexDirection: 'row' },
  indexCard: {
    width: 148,
    backgroundColor: VN_COLORS.bgCard,
    borderRadius: 12,
    padding: 12,
    marginRight: 10,
    borderWidth: 1,
    borderColor: VN_COLORS.border,
  },
  indexName: { color: VN_COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  indexValue: { fontSize: 18, fontWeight: '800', marginTop: 4 },
  indexChange: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  indexMeta: { color: VN_COLORS.textSecondary, fontSize: 11, marginTop: 6 },
  card: {
    backgroundColor: VN_COLORS.bgCard,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: VN_COLORS.border,
  },
  sectionTitle: { color: VN_COLORS.textPrimary, fontSize: 15, fontWeight: '700', marginBottom: 10 },
  breadthBar: {
    height: 8,
    borderRadius: 4,
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 8,
  },
  breadthLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  foreignRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: VN_COLORS.border,
  },
  foreignLabel: { color: VN_COLORS.textSecondary, fontSize: 13 },
  foreignValue: { fontSize: 13, fontWeight: '700' },
  heatmapGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  heatTile: {
    width: '22.8%',
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  heatSymbol: { color: VN_COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  heatPct: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  vsaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  filterRow: { flexDirection: 'row', gap: 6 },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: VN_COLORS.bgElevated,
  },
  filterChipActive: { backgroundColor: VN_COLORS.up },
  filterText: { color: VN_COLORS.textPrimary, fontSize: 11, fontWeight: '700' },
  signalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: VN_COLORS.border,
  },
  signalSymbolRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  signalSymbol: { color: VN_COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  vsaBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 },
  vsaBadgeText: { fontSize: 11, fontWeight: '800' },
  signalSub: { color: VN_COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  signalPrice: { color: VN_COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  signalPct: { fontSize: 12, fontWeight: '600', marginTop: 2 },
});
