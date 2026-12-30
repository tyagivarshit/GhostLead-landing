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
    label: 'Royal Blue Grid',
    description: 'Deep slate to royal blue engineering grid',
    bgClass: 'from-[#0f172a] via-[#1e3a8a] to-[#2563eb]',
    accentHex: '#60a5fa',
    secondaryHex: '#38bdf8',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    id: 'emerald',
    label: 'Emerald Signal',
    description: 'Crisp emerald verification pulse geometry',
    bgClass: 'from-[#064e3b] via-[#047857] to-[#0f766e]',
    accentHex: '#34d399',
    secondaryHex: '#5eead4',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'slate',
    label: 'Linear Slate',
    description: 'Minimal architectural slate engineering mesh',
    bgClass: 'from-[#0f172a] via-[#1e293b] to-[#334155]',
    accentHex: '#94a3b8',
    secondaryHex: '#60a5fa',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  {
    id: 'cyan',
    label: 'Sky Packet',
    description: 'Vibrant sky-to-royal-blue DNS vectors',
    bgClass: 'from-[#0c4a6e] via-[#0369a1] to-[#1d4ed8]',
    accentHex: '#38bdf8',
    secondaryHex: '#93c5fd',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    id: 'violet',
    label: 'Violet Node',
    description: 'Deep violet to cobalt contour geometry',
    bgClass: 'from-[#2e1065] via-[#4c1d95] to-[#1d4ed8]',
    accentHex: '#c4b5fd',
    secondaryHex: '#60a5fa',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    id: 'obsidian',
    label: 'Midnight Core',
    description: 'Crisp editorial navy with hairline glow',
    bgClass: 'from-[#0f172a] via-[#172554] to-[#1e293b]',
    accentHex: '#e2e8f0',
    secondaryHex: '#60a5fa',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
];

export const CATEGORY_STYLES = {
  Deliverability: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'SMTP & DNS': 'bg-sky-50 text-sky-700 border-sky-200',
  'Cold Outreach': 'bg-blue-50 text-blue-700 border-blue-200',
  'B2B Growth': 'bg-violet-50 text-violet-700 border-violet-200',
};

export function getCoverTheme(themeId) {
  return (
    BLOG_COVER_THEMES.find((item) => item.id === themeId) || BLOG_COVER_THEMES[0]
  );
}
