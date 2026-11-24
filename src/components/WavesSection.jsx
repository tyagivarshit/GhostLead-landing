import { Lock } from 'lucide-react';
import { WAVE_SCHEDULE } from '../lib/pricingPlans';

/**
 * 3 Wave Cards section dynamic and reactive to waitlist count and per-tier LTD model.
 * 
 * Wave 1: 30 Total Slots (Solo 15 • Pro 10 • Agency 5)
 * Wave 2: 50 Total Slots (Solo 10 • Pro 25 • Agency 15) (activates when totalCount >= 30)
 * Wave 3: 70 Total Slots (Solo 10 • Pro 40 • Agency 20) (activates when totalCount >= 80)
 * Total Capped: 150 slots (Solo 35 max, Pro 75 max, Agency 40 max; after 150 capped slots, Solo closes while Pro/Agency can continue in Wave 3 overflow when open).
 * 
 * @param {{ totalCount?: number, isLtdEnabled?: boolean, stats?: any }} props
 */
export function WavesSection({ totalCount = 0, isLtdEnabled = false, stats = null }) {
  const hasValidStatsNumbers =
    isLtdEnabled &&
    stats &&
    typeof stats.totalReserved === 'number' &&
    typeof stats.totalCap === 'number';

  // Use live stats when LTD is enabled and stats has valid numbers; otherwise fallback to totalCount
  const count = hasValidStatsNumbers
    ? Math.max(0, stats.totalReserved)
    : typeof totalCount === 'number' && !Number.isNaN(totalCount)
    ? Math.max(0, totalCount)
    : 0;

  // When LTD is enabled but numbers are not available (failure/staleness), hide live count numbers
  const showLiveCounts = !isLtdEnabled || hasValidStatsNumbers;
  const isOverflowOpen = Boolean(stats?.overflow?.open);

  // WAVE 1 (30 slots total: Solo 15 • Pro 10 • Agency 5)
  const isWave1Active = count < 30;

  // WAVE 2 (50 slots total: Solo 10 • Pro 25 • Agency 15, activates when count >= 30)
  const isWave2Upcoming = count < 30;
  const isWave2Active = count >= 30 && count < 80;
  const isWave2SoldOut = count >= 80;
  const wave2Percent = isWave2SoldOut 
    ? 100 
    : isWave2Active 
      ? Math.round(((count - 30) / 50) * 100) 
      : 0;

  // WAVE 3 (70 slots total: Solo 10 • Pro 40 • Agency 20, activates when count >= 80)
  const isWave3Locked = count < 80;
  const isWave3Active = count >= 80 && (count < 150 || (isLtdEnabled && isOverflowOpen));
  const isWave3SoldOut = count >= 150 && !(isLtdEnabled && isOverflowOpen);
  const wave3Percent = isWave3SoldOut 
    ? 100 
    : isWave3Active 
      ? Math.min(100, Math.round(((count - 80) / 70) * 100)) 
      : 0;

  return (
    <div className="space-y-3" data-testid="waves-section">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* ========================================================= */}
        {/* WAVE 1 (30 slots total: Solo 15 • Pro 10 • Agency 5)      */}
        {/* ========================================================= */}
        <div 
          data-testid="wave-card-1"
          className={`p-4 sm:p-5 rounded-2xl transition-all transform-gpu will-change-transform ${
            isWave1Active
              ? 'bg-white/95 border-2 border-blue-500 shadow-lg shadow-blue-500/10 hover:shadow-md'
              : 'bg-white/90 border border-black/[0.06] shadow-sm hover:shadow-md opacity-90'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
              isWave1Active ? 'text-blue-600' : 'text-[#86868b]'
            }`}>
              {isWave1Active ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  ACTIVE
                </>
              ) : (
                'SOLD OUT'
              )}
            </span>
            <span className={`text-[10px] sm:text-[11px] px-2.5 py-0.5 rounded-full ${
              isWave1Active
                ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white font-semibold shadow-xs uppercase tracking-wider'
                : 'bg-black/[0.04] text-[#86868b] border border-black/[0.04] font-medium'
            }`}>
              {isWave1Active 
                ? 'WAVE 1: ACTIVE NOW' 
                : showLiveCounts 
                  ? 'SOLD OUT (30/30)' 
                  : 'SOLD OUT'}
            </span>
          </div>

          <div className="font-semibold text-[#1d1d1f] text-base sm:text-lg mt-2">
            Wave 1: Founder Access
          </div>
          <div className="text-xs text-[#86868b] mt-0.5">
            30 Total Slots (Solo 15 • Pro 10 • Agency 5) • Solo ${WAVE_SCHEDULE.wave1.solo.price} / Pro ${WAVE_SCHEDULE.wave1.pro.price} / Agency ${WAVE_SCHEDULE.wave1.agency.price}
          </div>

          <div className="flex items-baseline mt-2">
            <span className="line-through text-slate-400 text-sm font-medium mr-2">$199</span>
            <span className="text-2xl font-extrabold text-blue-600">${WAVE_SCHEDULE.wave1.solo.price}</span>
          </div>

          <div className="text-xs text-[#86868b] mt-1">
            Save 60% • Lock for $0 today
          </div>
        </div>

        {/* ========================================================= */}
        {/* WAVE 2 (50 slots total: Solo 10 • Pro 25 • Agency 15)     */}
        {/* ========================================================= */}
        <div 
          data-testid="wave-card-2"
          className={`p-4 sm:p-5 rounded-2xl transition-all transform-gpu will-change-transform ${
            isWave2Active
              ? 'bg-white/95 border-2 border-purple-500/40 ring-1 ring-purple-500/20 shadow-sm hover:shadow-md'
              : isWave2Upcoming
                ? 'bg-white/90 border border-black/[0.06] shadow-sm hover:shadow-md opacity-75'
                : 'bg-white/90 border border-black/[0.06] shadow-sm hover:shadow-md opacity-90'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
              isWave2Active 
                ? 'text-purple-700' 
                : 'text-[#86868b]'
            }`}>
              {isWave2Active ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  ACTIVE NOW
                </>
              ) : isWave2SoldOut ? (
                'SOLD OUT'
              ) : (
                <>
                  <Lock className="w-3 h-3 text-[#86868b]" />
                  PENDING ACTIVATION
                </>
              )}
            </span>
            <span className={`text-[10px] sm:text-[11px] px-2.5 py-0.5 rounded-full ${
              isWave2Active
                ? 'bg-purple-600 text-white font-semibold shadow-xs uppercase tracking-wider'
                : 'bg-black/[0.04] text-[#86868b] border border-black/[0.04] font-medium'
            }`}>
              {isWave2Active 
                ? 'WAVE 2: ACTIVE NOW' 
                : isWave2SoldOut 
                  ? showLiveCounts ? 'SOLD OUT (50/50)' : 'SOLD OUT'
                  : 'Unlocks after Wave 1'}
            </span>
          </div>

          <div className="font-semibold text-[#1d1d1f] text-base sm:text-lg mt-2">
            Wave 2: Standard LTD
          </div>
          <div className="text-xs text-[#86868b] mt-0.5">
            50 Total Slots (Solo 10 • Pro 25 • Agency 15) • Solo ${WAVE_SCHEDULE.wave2.solo.price} / Pro ${WAVE_SCHEDULE.wave2.pro.price} / Agency ${WAVE_SCHEDULE.wave2.agency.price}
          </div>

          <div className="flex items-baseline mt-2">
            <span className="line-through text-slate-400 text-sm font-medium mr-2">$199</span>
            <span className="text-2xl font-extrabold text-[#1d1d1f]">${WAVE_SCHEDULE.wave2.solo.price}</span>
            <span className="text-xs text-[#86868b] font-medium ml-1.5">(planned)</span>
          </div>

          <div className="text-xs text-[#86868b] mt-1 min-h-[1.5rem]">
            +${WAVE_SCHEDULE.wave2.solo.price - WAVE_SCHEDULE.wave1.solo.price} price escalation
          </div>

          {/* Progress Bar */}
          {showLiveCounts && (
            <div 
              className="mt-3 w-full h-1.5 rounded-full overflow-hidden bg-black/[0.04]"
              role="progressbar"
              aria-valuenow={wave2Percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div 
                className={`h-full transition-all duration-500 rounded-full ${
                  isWave2Active ? 'bg-purple-600' : 'bg-slate-300'
                }`}
                style={{ width: `${wave2Percent}%` }} 
              />
            </div>
          )}

          <div className={`text-[10px] font-medium text-right mt-1.5 ${
            isWave2Active ? 'text-purple-700' : 'text-[#86868b]'
          }`}>
            {isWave2Upcoming
              ? 'Pending Activation'
              : showLiveCounts
                ? `${wave2Percent}% Claimed`
                : 'In Progress'}
          </div>
        </div>

        {/* ========================================================= */}
        {/* WAVE 3 (70 slots total: Solo 10 • Pro 40 • Agency 20)     */}
        {/* ========================================================= */}
        <div 
          data-testid="wave-card-3"
          className={`p-4 sm:p-5 rounded-2xl transition-all transform-gpu will-change-transform ${
            isWave3Active
              ? 'bg-white/95 border-2 border-purple-500/40 ring-1 ring-purple-500/20 shadow-sm hover:shadow-md'
              : isWave3Locked
                ? 'bg-white/90 border border-black/[0.06] shadow-sm hover:shadow-md opacity-60'
                : 'bg-white/90 border border-black/[0.06] shadow-sm hover:shadow-md opacity-90'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
              isWave3Active 
                ? 'text-purple-700' 
                : 'text-[#86868b]'
            }`}>
              {isWave3Active ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  {isLtdEnabled && isOverflowOpen && count >= 150 ? 'OVERFLOW ACTIVE' : 'ACTIVE NOW'}
                </>
              ) : isWave3SoldOut ? (
                'SOLD OUT'
              ) : (
                <>
                  <Lock className="w-3 h-3 text-[#86868b]" />
                  LOCKED
                </>
              )}
            </span>
            <span className={`text-[10px] sm:text-[11px] px-2.5 py-0.5 rounded-full ${
              isWave3Active
                ? 'bg-purple-600 text-white font-semibold shadow-xs uppercase tracking-wider'
                : 'bg-black/[0.04] text-[#86868b] border border-black/[0.04] font-medium'
            }`}>
              {isWave3Active 
                ? (isLtdEnabled && isOverflowOpen && count >= 150 ? 'WAVE 3: OVERFLOW' : 'WAVE 3: FINAL PHASE')
                : isWave3SoldOut 
                  ? 'ALL 150 SLOTS CLAIMED' 
                  : 'Unlocks after Wave 2'}
            </span>
          </div>

          <div className="font-semibold text-[#1d1d1f] text-base sm:text-lg mt-2">
            Wave 3: Final Lockdown
          </div>
          <div className="text-xs text-[#86868b] mt-0.5">
            70 Total Slots (Solo 10 • Pro 40 • Agency 20) • Solo ${WAVE_SCHEDULE.wave3.solo.price} / Pro ${WAVE_SCHEDULE.wave3.pro.price} / Agency ${WAVE_SCHEDULE.wave3.agency.price}
          </div>

          <div className="flex items-baseline mt-2">
            <span className="line-through text-slate-400 text-sm font-medium mr-2">$349</span>
            <span className="text-2xl font-extrabold text-[#1d1d1f]">${WAVE_SCHEDULE.wave3.pro.price}</span>
            <span className="text-xs text-[#86868b] font-medium ml-1.5">(Pro final)</span>
          </div>

          <div className="text-xs text-[#86868b] mt-1 min-h-[1.5rem]">
            Final LTD tier before shifting to $39-$159/mo
          </div>

          {/* Progress Bar */}
          {showLiveCounts && (
            <div 
              className="mt-3 w-full h-1.5 rounded-full overflow-hidden bg-black/[0.04]"
              role="progressbar"
              aria-valuenow={wave3Percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div 
                className={`h-full transition-all duration-500 rounded-full ${
                  isWave3Active ? 'bg-purple-600' : 'bg-slate-300'
                }`}
                style={{ width: `${wave3Percent}%` }} 
              />
            </div>
          )}

          <div className={`text-[10px] font-medium text-right mt-1.5 ${
            isWave3Active ? 'text-purple-700' : 'text-[#86868b]'
          }`}>
            {isWave3Locked
              ? 'Locked'
              : showLiveCounts
                ? `${wave3Percent}% Claimed`
                : (isLtdEnabled && isOverflowOpen && count >= 150 ? 'Overflow Open' : 'Active')}
          </div>
        </div>

      </div>

      {/* Cap & Overflow Explainer */}
      <div className="text-center text-[11px] text-[#86868b] pt-1">
        Total Capped: 150 slots (Solo 35 max, Pro 75 max, Agency 40 max; after 150 capped slots, Solo closes while Pro/Agency can continue in Wave 3 overflow when open).
      </div>
    </div>
  );
}

export default WavesSection;
