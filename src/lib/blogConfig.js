export const SITE_ORIGIN = 'https://ghostlead.co';
export const DEFAULT_AUTHOR_NAME = 'GhostLead Editorial Team';

export const BLOG_CATEGORIES = [
  'Deliverability',
  'SMTP & DNS',
  'Cold Outreach',
  'B2B Growth',
];

export const BLOG_CATEGORY_FILTERS = ['All', ...BLOG_CATEGORIES];

export const BLOG_COVER_THEMES = [
  {
    id: 'indigo',
    label: 'Indigo Grid',
    description: 'Deep obsidian with indigo engineering grid',
    bgClass: 'from-[#0b1026] via-[#0f1738] to-[#080c18]',
    accentHex: '#6366f1',
    secondaryHex: '#38bdf8',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/25',
  },
  {
    id: 'emerald',
    label: 'Emerald Signal',
    description: 'Dark slate with emerald verification pulses',
    bgClass: 'from-[#061816] via-[#0b2520] to-[#070d12]',
    accentHex: '#10b981',
    secondaryHex: '#2dd4bf',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
  },
  {
    id: 'slate',
    label: 'Linear Slate',
    description: 'Minimal monochrome slate engineering mesh',
    bgClass: 'from-[#0c111d] via-[#131b2e] to-[#070a12]',
    accentHex: '#94a3b8',
    secondaryHex: '#60a5fa',
    badgeClass: 'bg-slate-400/15 text-slate-200 border-slate-400/25',
  },
  {
    id: 'cyan',
    label: 'Cyan Packet',
    description: 'Carbon blue with crisp cyan DNS vectors',
    bgClass: 'from-[#061320] via-[#0a2136] to-[#050b14]',
    accentHex: '#06b6d4',
    secondaryHex: '#3b82f6',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/25',
  },
  {
    id: 'violet',
    label: 'Violet Node',
    description: 'Midnight charcoal with subtle violet contours',
    bgClass: 'from-[#120b24] via-[#1c1236] to-[#080812]',
    accentHex: '#8b5cf6',
    secondaryHex: '#ec4899',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-400/25',
  },
  {
    id: 'obsidian',
    label: 'Obsidian Core',
    description: 'Ultra-dark editorial monochrome with hairline glow',
    bgClass: 'from-[#08090d] via-[#11131a] to-[#050608]',
    accentHex: '#e2e8f0',
    secondaryHex: '#6366f1',
    badgeClass: 'bg-white/10 text-slate-200 border-white/15',
  },
];

export const CATEGORY_STYLES = {
  Deliverability: 'bg-emerald-500/12 text-emerald-300 border-emerald-400/25',
  'SMTP & DNS': 'bg-cyan-500/12 text-cyan-300 border-cyan-400/25',
  'Cold Outreach': 'bg-indigo-500/12 text-indigo-300 border-indigo-400/25',
  'B2B Growth': 'bg-violet-500/12 text-violet-300 border-violet-400/25',
};

export function getCoverTheme(themeId) {
  return (
    BLOG_COVER_THEMES.find((item) => item.id === themeId) || BLOG_COVER_THEMES[0]
  );
}
