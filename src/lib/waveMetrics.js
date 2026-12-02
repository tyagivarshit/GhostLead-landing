/**
 * Pure helper to calculate current active wave and slot metrics.
 * 
 * Wave Breakdown:
 * - Wave 1 (Founder Access): 30 Total Slots (Solo 15 • Pro 10 • Agency 5) — totalCount < 30 (0 to 29), maxSlots = 30
 * - Wave 2 (Standard LTD): 70 Total Slots (Solo 15 • Pro 35 • Agency 20) — 30 <= totalCount < 100 (0 to 69), maxSlots = 70
 * - Wave 3 (Final Lockdown): Unlimited Slots (Limited-Time Window) — totalCount >= 100, open to everyone who pays during the limited launch window before LTD closes.
 * 
 * @param {number} totalCount
 * @returns {{
 *   waveName: string,
 *   currentSlots: number,
 *   maxSlots: number | null,
 *   isUnlimited?: boolean,
 *   discountLabel: string,
 *   isClosed: boolean,
 *   soldOutMessage?: string
 * }}
 */
export function calculateWaveMetrics(totalCount = 0) {
  const count = typeof totalCount === 'number' && !Number.isNaN(totalCount)
    ? Math.max(0, totalCount)
    : 0;

  if (count < 30) {
    return {
      waveName: 'Wave 1',
      currentSlots: count,
      maxSlots: 30,
      discountLabel: '70% Off Lifetime Access',
      isClosed: false,
    };
  }

  if (count >= 30 && count < 100) {
    return {
      waveName: 'Wave 2',
      currentSlots: count - 30,
      maxSlots: 70,
      discountLabel: '50% Off Lifetime Access',
      isClosed: false,
    };
  }

  return {
    waveName: 'Wave 3',
    currentSlots: count - 100,
    maxSlots: null,
    isUnlimited: true,
    discountLabel: 'Final Wave: 30% Off Lifetime',
    isClosed: false,
  };
}

export const getWaveMetrics = calculateWaveMetrics;
