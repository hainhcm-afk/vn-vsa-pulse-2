import { VN_COLORS } from '../../constants/theme';

export interface OHLCV {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type VolumeState = 'ULTRA_HIGH' | 'HIGH' | 'NORMAL' | 'LOW';
export type SpreadState = 'WIDE' | 'NORMAL' | 'NARROW';
export type VSACategory = 'SOS' | 'SOW';
export type VSAPatternCode = 'SC' | 'NS' | 'DT' | 'TS' | 'BC' | 'UT' | 'ND' | 'UTAD';

export interface VSASignal {
  code: VSAPatternCode;
  name: string;
  category: VSACategory;
  time: number;
  price: number;
  volumeRatio: number;
  spreadRatio: number;
  closePosition: number;
  smartMoneyNote: string;
  actionBias: string;
}

export interface TechnicalIndicators {
  ma20: (number | null)[];
  ma50: (number | null)[];
  ma200: (number | null)[];
  ema20: (number | null)[];
  rsi14: (number | null)[];
  macd: {
    line: (number | null)[];
    signal: (number | null)[];
    histogram: (number | null)[];
  };
  bollinger: {
    upper: (number | null)[];
    middle: (number | null)[];
    lower: (number | null)[];
  };
}

export interface VSABarAnalysis {
  time: number;
  volume: number;
  volMA20: number | null;
  volRatio: number;
  volState: VolumeState;
  volColor: string;
  spread: number;
  spreadMA20: number | null;
  spreadRatio: number;
  spreadState: SpreadState;
  closePosition: number;
  signal: VSASignal | null;
}

export interface VSAAnalysisResult {
  bars: VSABarAnalysis[];
  signals: VSASignal[];
  indicators: TechnicalIndicators;
}

export class VSAEngine {
  private static sma(values: number[], period: number): (number | null)[] {
    const out: (number | null)[] = new Array(values.length).fill(null);
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i];
      if (i >= period) sum -= values[i - period];
      if (i >= period - 1) out[i] = sum / period;
    }
    return out;
  }

  private static ema(values: number[], period: number): (number | null)[] {
    const out: (number | null)[] = new Array(values.length).fill(null);
    if (values.length < period) return out;
    const k = 2 / (period + 1);
    let sum = 0;
    for (let i = 0; i < period; i++) sum += values[i];
    let prevEma = sum / period;
    out[period - 1] = prevEma;
    for (let i = period; i < values.length; i++) {
      prevEma = values[i] * k + prevEma * (1 - k);
      out[i] = prevEma;
    }
    return out;
  }

  private static rsi(closes: number[], period = 14): (number | null)[] {
    const out: (number | null)[] = new Array(closes.length).fill(null);
    if (closes.length <= period) return out;

    let gainSum = 0;
    let lossSum = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gainSum += diff;
      else lossSum += Math.abs(diff);
    }

    let avgGain = gainSum / period;
    let avgLoss = lossSum / period;
    out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

    for (let i = period + 1; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? Math.abs(diff) : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
  }

  private static macd(closes: number[], fast = 12, slow = 26, signalPeriod = 9) {
    const emaFast = this.ema(closes, fast);
    const emaSlow = this.ema(closes, slow);
    const line: (number | null)[] = closes.map((_, i) =>
      emaFast[i] !== null && emaSlow[i] !== null ? emaFast[i]! - emaSlow[i]! : null
    );

    const validLineValues: number[] = [];
    const validIndices: number[] = [];
    line.forEach((val, idx) => {
      if (val !== null) {
        validLineValues.push(val);
        validIndices.push(idx);
      }
    });

    const rawSignal = this.ema(validLineValues, signalPeriod);
    const signal: (number | null)[] = new Array(closes.length).fill(null);
    const histogram: (number | null)[] = new Array(closes.length).fill(null);

    rawSignal.forEach((sig, i) => {
      const origIdx = validIndices[i];
      if (sig !== null && line[origIdx] !== null) {
        signal[origIdx] = sig;
        histogram[origIdx] = line[origIdx]! - sig;
      }
    });

    return { line, signal, histogram };
  }

  private static bollingerBands(closes: number[], period = 20, mult = 2) {
    const middle = this.sma(closes, period);
    const upper: (number | null)[] = new Array(closes.length).fill(null);
    const lower: (number | null)[] = new Array(closes.length).fill(null);

    for (let i = period - 1; i < closes.length; i++) {
      const mean = middle[i]!;
      let variance = 0;
      for (let j = i - period + 1; j <= i; j++) {
        variance += Math.pow(closes[j] - mean, 2);
      }
      const stdDev = Math.sqrt(variance / period);
      upper[i] = mean + mult * stdDev;
      lower[i] = mean - mult * stdDev;
    }
    return { upper, middle, lower };
  }

  private static classifyVolume(ratio: number): { state: VolumeState; color: string } {
    if (ratio > 1.8) return { state: 'ULTRA_HIGH', color: VN_COLORS.volUltraHigh };
    if (ratio >= 1.2) return { state: 'HIGH', color: VN_COLORS.volHigh };
    if (ratio < 0.7) return { state: 'LOW', color: VN_COLORS.volLow };
    return { state: 'NORMAL', color: VN_COLORS.volNormal };
  }

  private static classifySpread(ratio: number): SpreadState {
    if (ratio > 1.35) return 'WIDE';
    if (ratio < 0.75) return 'NARROW';
    return 'NORMAL';
  }

  public static analyze(candles: OHLCV[]): VSAAnalysisResult {
    const closes = candles.map((c) => c.close);
    const volumes = candles.map((c) => c.volume);
    const spreads = candles.map((c) => Math.max(c.high - c.low, 1e-6));

    const volMA20 = this.sma(volumes, 20);
    const spreadMA20 = this.sma(spreads, 20);
    const ma20 = this.sma(closes, 20);
    const ma50 = this.sma(closes, 50);
    const ma200 = this.sma(closes, 200);
    const ema20 = this.ema(closes, 20);
    const rsi14 = this.rsi(closes, 14);
    const macd = this.macd(closes, 12, 26, 9);
    const bollinger = this.bollingerBands(closes, 20, 2);

    const bars: VSABarAnalysis[] = [];
    const signals: VSASignal[] = [];

    for (let i = 0; i < candles.length; i++) {
      const bar = candles[i];
      const spread = spreads[i];
      const vMA = volMA20[i];
      const sMA = spreadMA20[i];

      const volRatio = vMA && vMA > 0 ? bar.volume / vMA : 1;
      const spreadRatio = sMA && sMA > 0 ? spread / sMA : 1;
      const closePosition = (bar.close - bar.low) / spread;

      const { state: volState, color: volColor } = this.classifyVolume(volRatio);
      const spreadState = this.classifySpread(spreadRatio);

      let signal: VSASignal | null = null;

      if (i >= 20 && vMA && sMA) {
        const prev1 = candles[i - 1];
        const prev2 = candles[i - 2];
        const isDownBar = bar.close < prev1.close;
        const isUpBar = bar.close > prev1.close;

        const lookbackClose = candles[i - 10].close;
        const inDowntrend = bar.close < lookbackClose && (ma20[i] ? bar.close <= ma20[i]! : true);
        const inUptrend = bar.close > lookbackClose && (ma20[i] ? bar.close >= ma20[i]! : true);

        let recentHigh = -Infinity;
        let recentLow = Infinity;
        for (let k = i - 15; k < i; k++) {
          if (candles[k].high > recentHigh) recentHigh = candles[k].high;
          if (candles[k].low < recentLow) recentLow = candles[k].low;
        }

        const lowerShadowRatio = (Math.min(bar.open, bar.close) - bar.low) / spread;
        const upperShadowRatio = (bar.high - Math.max(bar.open, bar.close)) / spread;
        const volLowerThanPrev2 = bar.volume < prev1.volume && bar.volume < prev2.volume;

        if (
          inDowntrend &&
          isDownBar &&
          bar.low <= recentLow * 1.01 &&
          volState === 'ULTRA_HIGH' &&
          spreadState === 'WIDE' &&
          closePosition >= 0.3 &&
          lowerShadowRatio >= 0.25
        ) {
          signal = {
            code: 'SC',
            name: 'Selling Climax (Cao trào bán)',
            category: 'SOS',
            time: bar.time,
            price: bar.low,
            volumeRatio: volRatio,
            spreadRatio,
            closePosition,
            smartMoneyNote:
              'Áp lực bán tháo hoảng loạn đã bị dòng tiền tổ chức (Smart Money) hấp thụ mạnh ở vùng giá thấp.',
            actionBias: 'Theo dõi vùng tạo đáy, chờ nến Test/No Supply xác nhận.',
          };
        } else if (
          lowerShadowRatio >= 0.5 &&
          closePosition >= 0.55 &&
          (volState === 'HIGH' || volState === 'ULTRA_HIGH') &&
          bar.low <= recentLow * 1.02
        ) {
          signal = {
            code: 'DT',
            name: 'Down Thrust / Spring',
            category: 'SOS',
            time: bar.time,
            price: bar.low,
            volumeRatio: volRatio,
            spreadRatio,
            closePosition,
            smartMoneyNote:
              'Tổ chức ép giá thủng hỗ trợ để kích hoạt cắt lỗ, sau đó gom sạch hàng và kéo giá đóng cửa ở nửa trên.',
            actionBias: 'Tín hiệu đảo chiều tăng mạnh nếu phiên kế tiếp giữ trên vùng đóng cửa.',
          };
        } else if (
          inUptrend &&
          bar.low < prev1.low &&
          closePosition >= 0.55 &&
          volState === 'LOW' &&
          spreadState !== 'WIDE'
        ) {
          signal = {
            code: 'TS',
            name: 'Test of Supply (Kiểm định cung)',
            category: 'SOS',
            time: bar.time,
            price: bar.low,
            volumeRatio: volRatio,
            spreadRatio,
            closePosition,
            smartMoneyNote:
              'Smart Money nhúng giá xuống dưới đáy phiên trước để thử lực bán. Volume cạn kiệt chứng tỏ nguồn cung không còn.',
            actionBias: 'Điểm gia tăng vị thế an toàn khi giá vượt đỉnh nến Test.',
          };
        } else if (
          isDownBar &&
          spreadState === 'NARROW' &&
          volLowerThanPrev2 &&
          volRatio < 0.85 &&
          closePosition <= 0.5
        ) {
          signal = {
            code: 'NS',
            name: 'No Supply (Cạn cung)',
            category: 'SOS',
            time: bar.time,
            price: bar.low,
            volumeRatio: volRatio,
            spreadRatio,
            closePosition,
            smartMoneyNote:
              'Giá giảm nhẹ với thân hẹp nhưng khối lượng thấp hơn 2 phiên liền trước. Phe bán đã kiệt sức.',
            actionBias: 'Chờ phiên xác nhận tăng giá (Breakout/Up-bar) để giải ngân.',
          };
        } else if (
          inUptrend &&
          isUpBar &&
          bar.high >= recentHigh * 0.99 &&
          volState === 'ULTRA_HIGH' &&
          spreadState === 'WIDE' &&
          closePosition <= 0.65
        ) {
          signal = {
            code: 'BC',
            name: 'Buying Climax (Cao trào mua)',
            category: 'SOW',
            time: bar.time,
            price: bar.high,
            volumeRatio: volRatio,
            spreadRatio,
            closePosition,
            smartMoneyNote:
              'Hưng phấn mua đuổi (FOMO) ở vùng đỉnh tạo thanh khoản khổng lồ, nhưng tổ chức đang tranh thủ phân phối.',
            actionBias: 'Cảnh báo tạo đỉnh ngắn hạn, cân nhắc chốt lời từng phần.',
          };
        } else if (
          inUptrend &&
          bar.high > recentHigh &&
          bar.close < recentHigh &&
          upperShadowRatio >= 0.45 &&
          volState === 'ULTRA_HIGH'
        ) {
          signal = {
            code: 'UTAD',
            name: 'Upthrust After Distribution',
            category: 'SOW',
            time: bar.time,
            price: bar.high,
            volumeRatio: volRatio,
            spreadRatio,
            closePosition,
            smartMoneyNote:
              'Cú vượt đỉnh giả (Bull Trap) với Volume siêu cao nhằm thu hút nhỏ lẻ trước khi tổ chức xả mạnh.',
            actionBias: 'Tín hiệu phân phối rất mạnh — ưu tiên hạ tỷ trọng / bảo vệ lãi.',
          };
        } else if (
          upperShadowRatio >= 0.5 &&
          closePosition <= 0.35 &&
          (volState === 'HIGH' || volState === 'ULTRA_HIGH')
        ) {
          signal = {
            code: 'UT',
            name: 'Upthrust (Đẩy giá giả)',
            category: 'SOW',
            time: bar.time,
            price: bar.high,
            volumeRatio: volRatio,
            spreadRatio,
            closePosition,
            smartMoneyNote:
              'Giá được kéo mạnh trong phiên nhưng gặp lực cung tổ chức áp đảo, để lại râu nến trên dài.',
            actionBias: 'Tránh mua đuổi; cảnh giác rủi ro điều chỉnh sâu.',
          };
        } else if (
          isUpBar &&
          spreadState === 'NARROW' &&
          volLowerThanPrev2 &&
          volRatio < 0.85 &&
          closePosition >= 0.5
        ) {
          signal = {
            code: 'ND',
            name: 'No Demand (Cạn cầu)',
            category: 'SOW',
            time: bar.time,
            price: bar.high,
            volumeRatio: volRatio,
            spreadRatio,
            closePosition,
            smartMoneyNote:
              'Giá nhích tăng với biên độ hẹp nhưng Volume thấp hơn 2 phiên liền trước. Dòng tiền lớn không tham gia.',
            actionBias: 'Đà tăng thiếu bền vững, dễ đảo chiều nếu xuất hiện nến giảm xác nhận.',
          };
        }

        if (signal) signals.push(signal);
      }

      bars.push({
        time: bar.time,
        volume: bar.volume,
        volMA20: vMA,
        volRatio,
        volState,
        volColor,
        spread,
        spreadMA20: sMA,
        spreadRatio,
        spreadState,
        closePosition,
        signal,
      });
    }

    return {
      bars,
      signals,
      indicators: { ma20, ma50, ma200, ema20, rsi14, macd, bollinger },
    };
  }
}
