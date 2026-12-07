import { useState } from 'react';
import { Gift, Share2, Sparkles, Copy, Check, ArrowRight, Tag } from 'lucide-react';
import { PrebookingTimelineNote } from './PrebookingTimelineNote';
import {
  copyTextToClipboard,
  normalizeReferralCode,
  normalizePromoCode,
  extractCleanPromoCode,
} from '../lib/referralLinks';

/**
 * Pre-Booking & Referral Rewards Section.
 * Explains the LTD-gated 2,000 / 1,000 credit reward loop, displays active ?ref= / ?promo=
 * attribution when present, and surfaces any instant shareable referral code generated after pre-booking.
 *
 * @param {{
 *   activeRef?: string | null,
 *   activePromo?: string | null,
 *   prebookingCode?: string | null,
 *   prebookingShareUrl?: string | null,
 *   onOpenModal?: (tier?: string, headline?: string) => void
 * }} props
 */
export function PrebookingReferralSection({
  activeRef = null,
  activePromo = null,
  prebookingCode = null,
  prebookingShareUrl = null,
  onOpenModal,
}) {
  const [copied, setCopied] = useState(false);
  const cleanActiveRef = normalizeReferralCode(activeRef);
  const cleanActivePromo = normalizePromoCode(activePromo);
  const cleanShareCode = extractCleanPromoCode(prebookingCode || prebookingShareUrl || '');

  const handleCopy = async () => {
    if (!cleanShareCode) return;
    const ok = await copyTextToClipboard(cleanShareCode);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section
      id="referrals"
      aria-labelledby="prebooking-referral-heading"
      className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 pb-4 scroll-mt-24 sm:scroll-mt-28"
    >
      <div className="relative overflow-hidden rounded-[28px] border border-blue-200/70 bg-gradient-to-br from-white via-blue-50/40 to-indigo-50/50 p-6 sm:p-10 shadow-[0_20px_50px_-20px_rgba(37,99,235,0.16)]">
        <div
          className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-blue-400/10 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Offer Copy + Attribution */}
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-600/10 border border-blue-500/20 text-blue-700 text-xs font-semibold tracking-wide">
              <Gift className="w-3.5 h-3.5 text-blue-600" />
              <span>PRE-BOOKING &amp; LTD REFERRAL REWARDS</span>
            </div>

            <h2
              id="prebooking-referral-heading"
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight"
            >
              +2,000 credits for you + 1,000 credits for your friend when they grab an LTD
            </h2>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Lock your Lifetime Deal pre-booking today for $0 and share your personal referral code.
              Once your friend pre-books or signs up and activates an LTD, both accounts automatically
              unlock non-expiring bonus verification credits.
            </p>

            {(cleanActiveRef || cleanActivePromo) && (
              <div
                data-testid="active-attribution-banner"
                className="flex flex-wrap items-center gap-2.5 pt-1"
              >
                {cleanActiveRef && (
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200/80 text-xs text-emerald-900 font-medium">
                    <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Active Referral <strong className="font-mono font-bold">{cleanActiveRef}</strong> — +1,000 bonus credits unlock when you grab an LTD
                    </span>
                  </div>
                )}
                {cleanActivePromo && (
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200/80 text-xs text-indigo-900 font-medium">
                    <Tag className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>
                      Active Promo <strong className="font-mono font-bold">{cleanActivePromo}</strong> — +2,000 bonus credits unlock when you grab an LTD
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Reward Breakdown + Pre-Book / Instant Share Box */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-white/90 backdrop-blur border border-slate-200/80 p-5 shadow-sm space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/60">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                    For You
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                    +2,000
                  </div>
                  <div className="text-xs text-slate-600">credits per LTD</div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/60">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    For Your Friend
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                    +1,000
                  </div>
                  <div className="text-xs text-slate-600">credits on LTD</div>
                </div>
              </div>

              {cleanShareCode ? (
                <div className="space-y-2 pt-1">
                  <label
                    htmlFor="section-referral-code"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Your Instant Referral Code
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="section-referral-code"
                      type="text"
                      readOnly
                      value={cleanShareCode}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono font-bold tracking-wider text-slate-900 select-all focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenModal && onOpenModal('Pro', 'Lock Your Pre-Booking & Get Referral Code')}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Share2 className="w-4 h-4 text-blue-400" />
                  <span>Pre-Book ($0) &amp; Get Referral Code</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                Rewards unlock automatically once the referred user purchases or activates an LTD.
              </p>
              <PrebookingTimelineNote className="text-[11px] text-slate-500 text-center leading-relaxed pt-2 border-t border-slate-100" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default PrebookingReferralSection;
