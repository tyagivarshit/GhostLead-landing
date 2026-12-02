import { Lock } from 'lucide-react';
import { WAVE_SCHEDULE } from '../lib/pricingPlans';
import { calculateWaveMetrics } from '../lib/waveMetrics';

/**
 * 3 Wave Cards section dynamic and reactive to waitlist count and per-tier LTD model.
 * 
 * Wave 1: 30 Total Slots (Solo 15 • Pro 10 • Agency 5)
 * Wave 2: 70 Total Slots (Solo 15 • Pro 35 • Agency 20) (activates when totalCount >= 30)
 * Wave 3: Unlimited Slots (Limited-Time Window) (activates when totalCount >= 100)
 * Wave 1 & Wave 2 Combined Cap: 100 slots (Solo 30, Pro 45, Agency 25), followed by Wave 3 unlimited slots for a limited launch window before LTD closes.
 * 
 * @param {{ totalCount?: number, isLtdEnabled?: boolean, stats?: any, waveMetrics?: any }} props
 */
export function WavesSection({ totalCount = 0, isLtdEnabled = false, stats = null, waveMetrics = null }) {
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
  const activeWaveMetrics = waveMetrics ?? calculateWaveMetrics(count);
  const isWave3Unlimited = Boolean(activeWaveMetrics.isUnlimited || activeWaveMetrics.maxSlots === null);

  // WAVE 1 (30 slots total: Solo 15 • Pro 10 • Agency 5)
  const isWave1Active = count < 30;

  // WAVE 2 (70 slots total: Solo 15 • Pro 35 • Agency 20, activates when count >= 30)
  const isWave2Upcoming = count < 30;
  const isWave2Active = count >= 30 && count < 100;
  const isWave2SoldOut = count >= 100;
  const wave2Percent = isWave2SoldOut 
    ? 100 
    : isWave2Active 
      ? Math.round(((count - 30) / 70) * 100) 
      : 0;

  // WAVE 3 (Unlimited Slots — Limited-Time Window, activates when count >= 100)
  const isWave3Locked = count < 100 && !isWave3Unlimited;
  const isWave3Active = (count >= 100 || isWave3Unlimited) && !activeWaveMetrics.isClosed;
  const isWave3SoldOut = Boolean(activeWaveMetrics.isClosed);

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
        {/* WAVE 2 (70 slots total: Solo 15 • Pro 35 • Agency 20)     */}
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
                  ? showLiveCounts ? 'SOLD OUT (70/70)' : 'SOLD OUT'
                  : 'Unlocks after Wave 1'}
            </span>
          </div>

          <div className="font-semibold text-[#1d1d1f] text-base sm:text-lg mt-2">
            Wave 2: Standard LTD
          </div>
          <div className="text-xs text-[#86868b] mt-0.5">
            70 Total Slots (Solo 15 • Pro 35 • Agency 20) • Solo ${WAVE_SCHEDULE.wave2.solo.price} / Pro ${WAVE_SCHEDULE.wave2.pro.price} / Agency ${WAVE_SCHEDULE.wave2.agency.price}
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
        {/* WAVE 3 (Unlimited Slots — Limited-Time Window)            */}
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
                  ACTIVE NOW
                </>
              ) : isWave3SoldOut ? (
                'CLOSED'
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
                ? 'WAVE 3: FINAL PHASE'
                : isWave3SoldOut 
                  ? 'LAUNCH WINDOW CLOSED' 
                  : 'Unlocks after Wave 2'}
            </span>
          </div>

          <div className="font-semibold text-[#1d1d1f] text-base sm:text-lg mt-2">
            Wave 3: Final Lockdown
          </div>
          <div className="text-xs text-[#86868b] mt-0.5">
            Unlimited Slots (Limited-Time Window) • Solo ${WAVE_SCHEDULE.wave3.solo.price} / Pro ${WAVE_SCHEDULE.wave3.pro.price} / Agency ${WAVE_SCHEDULE.wave3.agency.price}
          </div>

          <div className="flex items-baseline mt-2">
            <span className="line-through text-slate-400 text-sm font-medium mr-2">$349</span>
            <span className="text-2xl font-extrabold text-[#1d1d1f]">${WAVE_SCHEDULE.wave3.pro.price}</span>
            <span className="text-xs text-[#86868b] font-medium ml-1.5">(Pro final)</span>
          </div>

          <div className="text-xs text-[#86868b] mt-1 min-h-[1.5rem]">
            Final LTD tier before shifting to $39-$159/mo
          </div>

          <div className={`text-[10px] font-medium text-right mt-3 ${
            isWave3Active ? 'text-purple-700' : 'text-[#86868b]'
          }`}>
            {isWave3Locked
              ? 'Locked'
              : isWave3SoldOut
                ? 'Closed'
                : 'Unlimited Slots (Limited-Time Window)'}
          </div>
        </div>

      </div>

      {/* Wave Cap & Launch Window Explainer */}
      <div className="text-center text-[11px] text-[#86868b] pt-1">
        Wave 1 &amp; Wave 2 Combined Cap: 100 slots (Solo 30, Pro 45, Agency 25), followed by Wave 3 unlimited slots for a limited launch window before LTD closes.
      </div>
    </div>
  );
}

export default WavesSection;
