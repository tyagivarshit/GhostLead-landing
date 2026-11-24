import type { MouseEvent } from 'react';

interface WaveBadgeProps {
  href?: string;
  className?: string;
  onOpenModal?: () => void;
  isLtdEnabled?: boolean;
  stats?: any;
}

export default function WaveBadge({
  href = '#pricing',
  className = '',
  onOpenModal,
  isLtdEnabled = false,
  stats = null,
}: WaveBadgeProps) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (onOpenModal) {
      e.preventDefault();
      onOpenModal();
    }
  };

  const hasNumbers =
    isLtdEnabled &&
    stats &&
    typeof stats.totalReserved === 'number' &&
    typeof stats.totalCap === 'number';

  const isAllCappedReserved = hasNumbers && stats.totalReserved >= stats.totalCap;
  const isOverflowOpen = Boolean(stats?.overflow?.open);

  const mobileText = isLtdEnabled
    ? isAllCappedReserved
      ? isOverflowOpen
        ? 'Wave 3 Overflow • Pro & Agency'
        : 'All 150 Slots Claimed'
      : hasNumbers
      ? `Early Access • ${stats.totalReserved}/${stats.totalCap} Claimed`
      : 'Early Access • From $79'
    : 'Early Access • 30 Slots Left';

  const middleText = isLtdEnabled
    ? isAllCappedReserved
      ? isOverflowOpen
        ? 'Wave 3 Overflow Open • Pro & Agency'
        : 'All 150 LTD Slots Claimed'
      : hasNumbers
      ? `${stats.totalReserved}/${stats.totalCap} Claimed • From $79`
      : 'Lifetime Access • From $79'
    : '30 Slots Only • From $79';

  return (
    <a
      href={href}
      onClick={handleClick}
      aria-label="Early Founder Access • Lock $0 Spot."
      className={`group inline-flex items-center gap-1.5 sm:gap-2.5 px-3 sm:px-4 py-1.5 rounded-full border border-sky-200/80 bg-sky-50/80 hover:bg-sky-100/90 backdrop-blur-sm shadow-sm transition-colors duration-200 whitespace-nowrap max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${className}`.trim()}
    >
      {/* Mobile compact text (< 640px) */}
      <span className="text-xs sm:hidden font-semibold text-slate-800 tracking-tight">
        {mobileText}
      </span>

      {/* Desktop left text (>= 640px) */}
      <span className="hidden sm:inline text-xs sm:text-sm font-semibold text-slate-800 tracking-tight">
        Early Founder Access
      </span>

      {/* Divider (>= 640px) */}
      <span aria-hidden="true" className="hidden sm:inline-flex h-3.5 w-[1px] bg-slate-300" />

      {/* Middle text (>= 640px) */}
      <span className="hidden sm:inline text-xs sm:text-sm font-normal text-slate-600">
        {middleText}
      </span>

      {/* Right action */}
      <span className="text-xs sm:text-sm font-semibold text-blue-600 group-hover:text-blue-700 ml-1 inline-flex items-center gap-1">
        <span>{isLtdEnabled && isAllCappedReserved && !isOverflowOpen ? 'Join Waitlist' : 'Lock $0 Spot'}</span>
        <span
          aria-hidden="true"
          className="transition-transform duration-200 group-hover:translate-x-0.5"
        >
          →
        </span>
      </span>
    </a>
  );
}
