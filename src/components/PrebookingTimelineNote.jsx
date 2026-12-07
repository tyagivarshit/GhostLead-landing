export const PREBOOKING_TIMELINE_NOTE =
  'General onboarding opens on December 21, 2026. Early-access registrants receive a 24-hour early window starting December 20, 2026, and your private access link will be sent by email when your window opens.';

/**
 * Subtle, factual onboarding timeline note rendered near pre-booking forms and CTAs.
 *
 * @param {{ className?: string }} props
 */
export function PrebookingTimelineNote({
  className = 'text-xs text-slate-500 leading-relaxed',
}) {
  return <p className={className}>{PREBOOKING_TIMELINE_NOTE}</p>;
}

export default PrebookingTimelineNote;
