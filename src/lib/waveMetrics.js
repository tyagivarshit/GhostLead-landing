/**
 * Pure helper to calculate current active wave and slot metrics.
 * 
 * Wave Breakdown:
 * - Wave 1: 30 Total Slots (Solo 15 • Pro 10 • Agency 5) — totalCount < 30 (0 to 29), maxSlots = 30
 * - Wave 2: 50 Total Slots (Solo 10 • Pro 25 • Agency 15) — 30 <= totalCount < 80 (0 to 49), maxSlots = 50
 * - Wave 3: 70 Total Slots (Solo 10 • Pro 40 • Agency 20) — 80 <= totalCount < 150 (0 to 69), maxSlots = 70
 * - Total Capped: 150 slots (Solo 35 max, Pro 75 max, Agency 40 max; after 150 capped slots, Solo closes while Pro/Agency can continue in Wave 3 overflow when open).
 * - Closed / SaaS: totalCount >= 150
 * 
 * @param {number} totalCount
 * @returns {{
 *   waveName: string,
 *   currentSlots: number,
 *   maxSlots: number,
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

  if (count >= 30 && count < 80) {
    return {
      waveName: 'Wave 2',
      currentSlots: count - 30,
      maxSlots: 50,
      discountLabel: '50% Off Lifetime Access',
      isClosed: false,
    };
  }

  if (count >= 80 && count < 150) {
    return {
      waveName: 'Wave 3',
      currentSlots: count - 80,
      maxSlots: 70,
      discountLabel: 'Final Wave: 30% Off Lifetime',
      isClosed: false,
    };
  }

  return {
    waveName: 'Wave 3',
    currentSlots: 70,
    maxSlots: 70,
    discountLabel: 'Final Wave: 30% Off Lifetime',
    isClosed: true,
    soldOutMessage: 'All Lifetime Access (LTD) slots have been claimed! Join standard launch waitlist.',
  };
}

export const getWaveMetrics = calculateWaveMetrics;
