import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { VN_COLORS, getVNPriceColor } from '../constants/theme';
import { OHLCV, VSAEngine, VSASignal } from '../core/vsa/VSAEngine';
import { marketDataService } from '../services/MarketDataService';

const TIMEFRAMES = ['1m', '5m', '15m', '1H', '1D'] as const;
type Timeframe = (typeof TIMEFRAMES)[number];

interface ChartScreenProps {
  route?: { params?: { symbol?: string } };
}

export const ChartScreen: React.FC<ChartScreenProps> = ({ route }) => {
  const symbol = route?.params?.symbol ?? 'HPG';
  const webViewRef = useRef<WebView>(null);

  const [timeframe, setTimeframe] = useState<Timeframe>('1D');
  const [candles, setCandles] = useState<OHLCV[]>([]);
  const [refPrice, setRefPrice] = useState<number>(28.0);
  const [showMA, setShowMA] = useState<boolean>(true);
  const [showBB, setShowBB] = useState<boolean>(false);
  const [selectedSignal, setSelectedSignal] = useState<VSASignal | null>(null);

  useEffect(() => {
    let mounted = true;
    marketDataService.getHistoricalCandles(symbol, timeframe).then((res) => {
      if (mounted) {
        setCandles(res.candles);
        setRefPrice(res.refPrice);
      }
    });

    const unsubscribe = marketDataService.subscribeQuote(symbol, (tick) => {
      setCandles((prev) => {
        if (!prev.length) return prev;
        const last = prev[prev.length - 1];
        const updatedLast: OHLCV = {
          ...last,
          close: tick.lastPrice,
          high: Math.max(last.high, tick.lastPrice),
          low: Math.min(last.low, tick.lastPrice),
          volume: last.volume + tick.matchedVolume,
        };
        return [...prev.slice(0, -1), updatedLast];
      });
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [symbol, timeframe]);

  const analysis = useMemo(() => VSAEngine.analyze(candles), [candles]);

  const lastCandle = candles[candles.length - 1];
  const lastPrice = lastCandle?.close ?? refPrice;
  const change = lastPrice - refPrice;
  const changePct = refPrice > 0 ? (change / refPrice) * 100 : 0;
  const ceilingPrice = Number((refPrice * 1.07).toFixed(2));
  const floorPrice = Number((refPrice * 0.93).toFixed(2));
  const priceColor = getVNPriceColor(lastPrice, refPrice, ceilingPrice, floorPrice);

  useEffect(() => {
    if (!candles.length || !webViewRef.current) return;

    const payload = {
      type: 'UPDATE_CHART',
      candles,
      volumes: analysis.bars.map((b) => ({
        time: b.time,
        value: b.volume,
        color: b.volColor,
      })),
      markers: analysis.signals.map((s) => ({
        time: s.time,
        position: s.category === 'SOS' ? 'belowBar' : 'aboveBar',
        color: s.category === 'SOS' ? VN_COLORS.up : VN_COLORS.down,
        shape: s.category === 'SOS' ? 'arrowUp' : 'arrowDown',
        text: s.code,
      })),
      ma20: showMA
        ? candles
            .map((c, i) =>
              analysis.indicators.ma20[i] !== null
                ? { time: c.time, value: analysis.indicators.ma20[i] }
                : null
            )
            .filter(Boolean)
        : [],
      ma50: showMA
        ? candles
            .map((c, i) =>
              analysis.indicators.ma50[i] !== null
                ? { time: c.time, value: analysis.indicators.ma50[i] }
                : null
            )
            .filter(Boolean)
        : [],
      bbUpper: showBB
        ? candles
            .map((c, i) =>
              analysis.indicators.bollinger.upper[i] !== null
                ? { time: c.time, value: analysis.indicators.bollinger.upper[i] }
                : null
            )
            .filter(Boolean)
        : [],
      bbLower: showBB
        ? candles
            .map((c, i) =>
              analysis.indicators.bollinger.lower[i] !== null
                ? { time: c.time, value: analysis.indicators.bollinger.lower[i] }
                : null
            )
            .filter(Boolean)
        : [],
    };

    webViewRef.current.postMessage(JSON.stringify(payload));
  }, [candles, analysis, showMA, showBB]);

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'CANDLE_CLICK' && msg.time) {
        const matched = analysis.signals.find((s) => s.time === msg.time) ?? null;
        setSelectedSignal(matched);
      }
    } catch {
      // Ignore invalid messages
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <View style={styles.symbolRow}>
            <Text style={styles.symbolText}>{symbol}</Text>
            <View style={styles.exchangeBadge}>
              <Text style={styles.exchangeText}>HOSE</Text>
            </View>
          </View>
          <Text style={styles.subText}>
            Trần: <Text style={{ color: VN_COLORS.ceiling }}>{ceilingPrice.toFixed(2)}</Text>
            {'  '}TC: <Text style={{ color: VN_COLORS.ref }}>{refPrice.toFixed(2)}</Text>
            {'  '}Sàn: <Text style={{ color: VN_COLORS.floor }}>{floorPrice.toFixed(2)}</Text>
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.priceText, { color: priceColor }]}>{lastPrice.toFixed(2)}</Text>
          <Text style={[styles.changeText, { color: priceColor }]}>
            {change >= 0 ? '+' : ''}
            {change.toFixed(2)} ({changePct >= 0 ? '+' : ''}
            {changePct.toFixed(2)}%)
          </Text>
        </View>
      </View>

      <View style={styles.toolbar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {TIMEFRAMES.map((tf) => (
            <TouchableOpacity
              key={tf}
              style={[styles.tfBtn, timeframe === tf && styles.tfBtnActive]}
              onPress={() => setTimeframe(tf)}
            >
              <Text style={[styles.tfText, timeframe === tf && styles.tfTextActive]}>{tf}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.tfBtn, showMA && styles.indicatorActive]}
            onPress={() => setShowMA((v) => !v)}
          >
            <Text style={styles.tfText}>MA20/50</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tfBtn, showBB && styles.indicatorActive]}
            onPress={() => setShowBB((v) => !v)}
          >
            <Text style={styles.tfText}>BB</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <View style={styles.chartWrapper}>
        <WebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: LIGHTWEIGHT_CHARTS_HTML }}
          onMessage={handleWebViewMessage}
          scrollEnabled={false}
          style={{ backgroundColor: VN_COLORS.bgPrimary }}
        />
      </View>

      <View style={styles.legendBar}>
        <LegendDot color={VN_COLORS.volUltraHigh} label="Ultra Vol (>1.8x)" />
        <LegendDot color={VN_COLORS.volHigh} label="High Vol (1.2-1.8x)" />
        <LegendDot color={VN_COLORS.volLow} label="Low Vol (<0.7x)" />
      </View>

      {selectedSignal ? (
        <View
          style={[
            styles.signalCard,
            {
              borderLeftColor:
                selectedSignal.category === 'SOS' ? VN_COLORS.up : VN_COLORS.down,
            },
          ]}
        >
          <View style={styles.signalCardHeader}>
            <Text
              style={[
                styles.signalTitle,
                {
                  color:
                    selectedSignal.category === 'SOS' ? VN_COLORS.up : VN_COLORS.down,
                },
              ]}
            >
              [{selectedSignal.code}] {selectedSignal.name}
            </Text>
            <TouchableOpacity onPress={() => setSelectedSignal(null)}>
              <Text style={styles.closeBtn}>Đóng</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.signalMetrics}>
            Vol: {selectedSignal.volumeRatio.toFixed(2)}x MA20 • Spread:{' '}
            {selectedSignal.spreadRatio.toFixed(2)}x MA20 • Close Pos:{' '}
            {(selectedSignal.closePosition * 100).toFixed(0)}%
          </Text>
          <Text style={styles.signalBody}>{selectedSignal.smartMoneyNote}</Text>
          <Text style={styles.signalAction}>Hành động: {selectedSignal.actionBias}</Text>
        </View>
      ) : (
        <View style={styles.hintBar}>
          <Text style={styles.hintText}>
            Chạm vào nến có nhãn VSA (SC, NS, DT, TS, BC, UT, ND) để xem phân tích dòng tiền.
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
};

const LegendDot = ({ color, label }: { color: string; label: string }) => (
  <View style={styles.legendItem}>
    <View style={[styles.dot, { backgroundColor: color }]} />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

const LIGHTWEIGHT_CHARTS_HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <script src="https://unpkg.com/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js"></script>
  <style>
    html, body, #chart { margin: 0; padding: 0; width: 100%; height: 100%; background: #0B0E14; overflow: hidden; }
  </style>
</head>
<body>
  <div id="chart"></div>
  <script>
    const chart = LightweightCharts.createChart(document.getElementById('chart'), {
      layout: { background: { color: '#0B0E14' }, textColor: '#9CA3AF' },
      grid: { vertLines: { color: '#1A202E' }, horzLines: { color: '#1A202E' } },
      crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
      timeScale: { borderColor: '#262E3F', timeVisible: true },
      rightPriceScale: { borderColor: '#262E3F' }
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00C805', downColor: '#FF3B30',
      borderVisible: false, wickUpColor: '#00C805', wickDownColor: '#FF3B30'
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });

    const ma20Series = chart.addLineSeries({ color: '#FFD60A', lineWidth: 1.5 });
    const ma50Series = chart.addLineSeries({ color: '#32ADE6', lineWidth: 1.5 });
    const bbUpperSeries = chart.addLineSeries({ color: 'rgba(191, 90, 242, 0.5)', lineWidth: 1 });
    const bbLowerSeries = chart.addLineSeries({ color: 'rgba(191, 90, 242, 0.5)', lineWidth: 1 });

    chart.subscribeClick((param) => {
      if (param && param.time) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'CANDLE_CLICK',
          time: param.time
        }));
      }
    });

    function onMessage(event) {
      const data = JSON.parse(event.data);
      if (data.type === 'UPDATE_CHART') {
        candleSeries.setData(data.candles);
        candleSeries.setMarkers(data.markers);
        volumeSeries.setData(data.volumes);
        ma20Series.setData(data.ma20);
        ma50Series.setData(data.ma50);
        bbUpperSeries.setData(data.bbUpper);
        bbLowerSeries.setData(data.bbLower);
      }
    }
    document.addEventListener('message', onMessage);
    window.addEventListener('message', onMessage);
  </script>
</body>
</html>
`;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: VN_COLORS.bgPrimary },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: VN_COLORS.border,
  },
  symbolRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  symbolText: { color: VN_COLORS.textPrimary, fontSize: 22, fontWeight: '700' },
  exchangeBadge: {
    backgroundColor: VN_COLORS.bgElevated,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  exchangeText: { color: VN_COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  subText: { color: VN_COLORS.textSecondary, fontSize: 12, marginTop: 4 },
  priceText: { fontSize: 22, fontWeight: '700' },
  changeText: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  toolbar: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: VN_COLORS.border,
  },
  tfBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginRight: 8,
    backgroundColor: VN_COLORS.bgCard,
  },
  tfBtnActive: { backgroundColor: VN_COLORS.up },
  indicatorActive: { borderWidth: 1, borderColor: VN_COLORS.ref },
  tfText: { color: VN_COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  tfTextActive: { color: '#0B0E14', fontWeight: '700' },
  chartWrapper: { flex: 1 },
  legendBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 6,
    backgroundColor: VN_COLORS.bgCard,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: VN_COLORS.textSecondary, fontSize: 11 },
  signalCard: {
    backgroundColor: VN_COLORS.bgElevated,
    margin: 12,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
  },
  signalCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  signalTitle: { fontSize: 14, fontWeight: '700' },
  closeBtn: { color: VN_COLORS.textSecondary, fontSize: 12 },
  signalMetrics: { color: VN_COLORS.ref, fontSize: 11, marginBottom: 6 },
  signalBody: { color: VN_COLORS.textPrimary, fontSize: 13, lineHeight: 18 },
  signalAction: {
    color: VN_COLORS.textSecondary,
    fontSize: 12,
    marginTop: 6,
    fontWeight: '600',
  },
  hintBar: { padding: 12, backgroundColor: VN_COLORS.bgCard },
  hintText: { color: VN_COLORS.textSecondary, fontSize: 12, textAlign: 'center' },
});
