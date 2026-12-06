import { OHLCV, VSACategory, VSAPatternCode } from '../core/vsa/VSAEngine';

export interface MarketIndexSnapshot {
  code: 'VN-INDEX' | 'VN30' | 'HNX-INDEX' | 'UPCOM';
  value: number;
  refValue: number;
  change: number;
  changePct: number;
  totalValueBil: number;
  advancers: number;
  unchanged: number;
  decliners: number;
  foreignNetBil: number;
}

export interface QuoteTick {
  symbol: string;
  lastPrice: number;
  matchedVolume: number;
  timestamp: number;
}

export interface HeatmapStock {
  symbol: string;
  price: number;
  refPrice: number;
  ceilingPrice: number;
  floorPrice: number;
  changePct: number;
}

export interface LiveVSASignalItem {
  symbol: string;
  exchange: 'HOSE' | 'HNX' | 'UPCOM';
  code: VSAPatternCode;
  patternName: string;
  category: VSACategory;
  price: number;
  changePct: number;
  volumeRatio: number;
  rsi14: number;
}

type ProviderMode = 'LIVE_WS' | 'MOCK';

class MarketDataService {
  private mode: ProviderMode = 'MOCK';
  private ws: WebSocket | null = null;
  private quoteListeners = new Map<string, Set<(tick: QuoteTick) => void>>();
  private indexListeners = new Set<(indices: MarketIndexSnapshot[]) => void>();
  private mockTimer: ReturnType<typeof setInterval> | null = null;

  private restBaseUrl = 'https://api.your-vnstock-gateway.vn/v1';
  private wsUrl = 'wss://stream.your-vnstock-gateway.vn/ws';
  private authToken = '';

  public configure(config: {
    mode: ProviderMode;
    restBaseUrl?: string;
    wsUrl?: string;
    authToken?: string;
  }) {
    this.mode = config.mode;
    if (config.restBaseUrl) this.restBaseUrl = config.restBaseUrl;
    if (config.wsUrl) this.wsUrl = config.wsUrl;
    if (config.authToken) this.authToken = config.authToken;

    if (this.mode === 'LIVE_WS') this.connectWebSocket();
    else this.startMockStream();
  }

  private connectWebSocket() {
    if (this.ws) this.ws.close();
    this.ws = new WebSocket(`${this.wsUrl}?token=${this.authToken}`);

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'QUOTE') {
          this.quoteListeners.get(msg.payload.symbol)?.forEach((cb) => cb(msg.payload));
        } else if (msg.type === 'INDICES') {
          this.indexListeners.forEach((cb) => cb(msg.payload));
        }
      } catch {
        // Ignore malformed packets
      }
    };

    this.ws.onerror = () => {
      this.startMockStream();
    };
  }

  private startMockStream() {
    if (this.mockTimer) return;
    let vnIdx = 1285.4;

    const emitSnapshot = () => {
      const delta = (Math.random() - 0.48) * 1.2;
      vnIdx = Number((vnIdx + delta).toFixed(2));
      const ref = 1278.0;

      const snapshot: MarketIndexSnapshot[] = [
        {
          code: 'VN-INDEX',
          value: vnIdx,
          refValue: ref,
          change: vnIdx - ref,
          changePct: ((vnIdx - ref) / ref) * 100,
          totalValueBil: 18420,
          advancers: 245,
          unchanged: 62,
          decliners: 138,
          foreignNetBil: 312.5,
        },
        {
          code: 'VN30',
          value: vnIdx + 42.1,
          refValue: ref + 38,
          change: vnIdx + 4.1 - ref,
          changePct: ((vnIdx + 4.1 - ref) / (ref + 38)) * 100,
          totalValueBil: 9240,
          advancers: 19,
          unchanged: 4,
          decliners: 7,
          foreignNetBil: 215.0,
        },
        {
          code: 'HNX-INDEX',
          value: 241.8,
          refValue: 240.5,
          change: 1.3,
          changePct: 0.54,
          totalValueBil: 1680,
          advancers: 92,
          unchanged: 55,
          decliners: 68,
          foreignNetBil: -18.2,
        },
        {
          code: 'UPCOM',
          value: 93.45,
          refValue: 93.1,
          change: 0.35,
          changePct: 0.38,
          totalValueBil: 890,
          advancers: 140,
          unchanged: 80,
          decliners: 105,
          foreignNetBil: 12.4,
        },
      ];
      this.indexListeners.forEach((cb) => cb(snapshot));

      this.quoteListeners.forEach((listeners, symbol) => {
        const tick: QuoteTick = {
          symbol,
          lastPrice: Number((28.4 + (Math.random() - 0.5) * 0.4).toFixed(2)),
          matchedVolume: Math.floor(Math.random() * 15000) + 1000,
          timestamp: Math.floor(Date.now() / 1000),
        };
        listeners.forEach((cb) => cb(tick));
      });
    };

    emitSnapshot();
    this.mockTimer = setInterval(emitSnapshot, 1500);
  }

  public subscribeIndices(cb: (indices: MarketIndexSnapshot[]) => void): () => void {
    this.indexListeners.add(cb);
    if (this.mode === 'MOCK') this.startMockStream();
    return () => this.indexListeners.delete(cb);
  }

  public subscribeQuote(symbol: string, cb: (tick: QuoteTick) => void): () => void {
    if (!this.quoteListeners.has(symbol)) {
      this.quoteListeners.set(symbol, new Set());
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ action: 'SUBSCRIBE', symbol }));
      }
    }
    this.quoteListeners.get(symbol)!.add(cb);
    if (this.mode === 'MOCK') this.startMockStream();

    return () => {
      this.quoteListeners.get(symbol)?.delete(cb);
    };
  }

  public async getHistoricalCandles(
    symbol: string,
    timeframe: string
  ): Promise<{ candles: OHLCV[]; refPrice: number }> {
    if (this.mode === 'LIVE_WS') {
      const res = await fetch(
        `${this.restBaseUrl}/ohlcv?symbol=${symbol}&resolution=${timeframe}`,
        { headers: { Authorization: `Bearer ${this.authToken}` } }
      );
      return res.json();
    }

    const now = Math.floor(Date.now() / 1000);
    const step = timeframe === '1D' ? 86400 : 3600;
    const candles: OHLCV[] = [];
    let price = 26.5;

    for (let i = 120; i >= 0; i--) {
      const drift = (Math.random() - 0.48) * 0.6;
      const open = Number(price.toFixed(2));
      const close = Number(Math.max(15, open + drift).toFixed(2));
      const high = Number((Math.max(open, close) + Math.random() * 0.45).toFixed(2));
      const low = Number((Math.min(open, close) - Math.random() * 0.45).toFixed(2));
      const volume = Math.floor(8_000_000 + Math.random() * 12_000_000);
      candles.push({ time: now - i * step, open, high, low, close, volume });
      price = close;
    }

    // Cấy mẫu hình DT (Spring) ở nến gần cuối để kiểm chứng marker
    const idx = candles.length - 5;
    candles[idx].low = Number((candles[idx].open - 1.2).toFixed(2));
    candles[idx].close = Number((candles[idx].open + 0.35).toFixed(2));
    candles[idx].volume = 34_000_000;

    return { candles, refPrice: candles[candles.length - 2].close };
  }

  public async getHeatmapSnapshot(): Promise<HeatmapStock[]> {
    return [
      { symbol: 'HPG', price: 29.1, refPrice: 28.0, ceilingPrice: 29.95, floorPrice: 26.05, changePct: 3.93 },
      { symbol: 'SSI', price: 35.8, refPrice: 33.5, ceilingPrice: 35.8, floorPrice: 31.2, changePct: 6.87 },
      { symbol: 'FPT', price: 134.5, refPrice: 132.0, ceilingPrice: 141.2, floorPrice: 122.8, changePct: 1.89 },
      { symbol: 'VCB', price: 91.0, refPrice: 91.0, ceilingPrice: 97.3, floorPrice: 84.7, changePct: 0.0 },
      { symbol: 'MWG', price: 62.4, refPrice: 64.0, ceilingPrice: 68.4, floorPrice: 59.6, changePct: -2.5 },
      { symbol: 'TCB', price: 24.8, refPrice: 24.1, ceilingPrice: 25.75, floorPrice: 22.45, changePct: 2.9 },
      { symbol: 'VHM', price: 41.2, refPrice: 42.1, ceilingPrice: 45.0, floorPrice: 39.2, changePct: -2.14 },
      { symbol: 'MBB', price: 25.3, refPrice: 24.6, ceilingPrice: 26.3, floorPrice: 22.9, changePct: 2.85 },
    ];
  }

  public async getLiveVSASignals(): Promise<LiveVSASignalItem[]> {
    return [
      { symbol: 'HPG', exchange: 'HOSE', code: 'DT', patternName: 'Down Thrust / Spring', category: 'SOS', price: 29.1, changePct: 3.93, volumeRatio: 2.1, rsi14: 58.2 },
      { symbol: 'SSI', exchange: 'HOSE', code: 'TS', patternName: 'Test of Supply', category: 'SOS', price: 35.8, changePct: 6.87, volumeRatio: 0.58, rsi14: 64.5 },
      { symbol: 'PVS', exchange: 'HNX', code: 'NS', patternName: 'No Supply (Cạn cung)', category: 'SOS', price: 41.6, changePct: -0.48, volumeRatio: 0.52, rsi14: 49.1 },
      { symbol: 'STB', exchange: 'HOSE', code: 'SC', patternName: 'Selling Climax', category: 'SOS', price: 31.2, changePct: -1.85, volumeRatio: 2.45, rsi14: 32.4 },
      { symbol: 'MWG', exchange: 'HOSE', code: 'UT', patternName: 'Upthrust (Đẩy giá giả)', category: 'SOW', price: 62.4, changePct: -2.5, volumeRatio: 1.95, rsi14: 69.8 },
      { symbol: 'VHM', exchange: 'HOSE', code: 'ND', patternName: 'No Demand (Cạn cầu)', category: 'SOW', price: 41.2, changePct: 0.24, volumeRatio: 0.62, rsi14: 53.0 },
      { symbol: 'VGI', exchange: 'UPCOM', code: 'BC', patternName: 'Buying Climax', category: 'SOW', price: 78.5, changePct: 4.12, volumeRatio: 2.35, rsi14: 79.4 },
    ];
  }
}

export const marketDataService = new MarketDataService();
