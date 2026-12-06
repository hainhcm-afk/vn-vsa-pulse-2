export const VN_COLORS = {
  bgPrimary: '#0B0E14',
  bgCard: '#151A24',
  bgElevated: '#1E2534',
  border: '#262E3F',
  textPrimary: '#F3F4F6',
  textSecondary: '#9CA3AF',

  // Quy chuẩn màu chứng khoán Việt Nam
  up: '#00C805',
  down: '#FF3B30',
  ref: '#FFD60A',
  ceiling: '#BF5AF2',
  floor: '#32ADE6',

  // Màu thanh khối lượng VSA
  volUltraHigh: '#BF5AF2',
  volHigh: '#FF9F0A',
  volNormal: '#3B4252',
  volLow: '#232834',
} as const;

export function getVNPriceColor(
  price: number,
  refPrice: number,
  ceilingPrice?: number,
  floorPrice?: number
): string {
  if (ceilingPrice && price >= ceilingPrice) return VN_COLORS.ceiling;
  if (floorPrice && price <= floorPrice) return VN_COLORS.floor;
  if (price > refPrice) return VN_COLORS.up;
  if (price < refPrice) return VN_COLORS.down;
  return VN_COLORS.ref;
}
