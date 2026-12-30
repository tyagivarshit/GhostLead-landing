import { getCoverTheme } from '../../lib/blogConfig';

/**
 * Custom geometric SVG/CSS tech cover graphic for GhostLead editorial articles.
 * Keyed by cover_theme + category so there are zero broken images.
 */
export function BlogCoverGraphic({
  theme = 'indigo',
  category = 'Deliverability',
  className = 'aspect-[16/9]',
  compact = false,
}) {
  const palette = getCoverTheme(theme);
  const patternId = `gl-grid-${theme}-${compact ? 'sm' : 'lg'}`;
  const glowId = `gl-glow-${theme}-${compact ? 'sm' : 'lg'}`;

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-br ${palette.bgClass} ${className}`}
      aria-hidden="true"
    >
      {/* Subtle radial ambient glow */}
      <div
        className="absolute -top-16 -right-16 w-64 h-64 rounded-full blur-3xl opacity-30 pointer-events-none"
        style={{ background: palette.accentHex }}
      />
      <div
        className="absolute -bottom-20 -left-16 w-56 h-56 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ background: palette.secondaryHex }}
      />

      {/* Crisp geometric SVG illustration tailored to category */}
      <svg
        viewBox="0 0 640 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern
            id={patternId}
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(255,255,255,0.045)"
              strokeWidth="1"
            />
          </pattern>
          <radialGradient id={glowId} cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={palette.accentHex} stopOpacity="0.28" />
            <stop offset="100%" stopColor={palette.accentHex} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="640" height="360" fill={`url(#${patternId})`} />
        <rect width="640" height="360" fill={`url(#${glowId})`} />

        {category === 'SMTP & DNS' ? (
          <g opacity="0.92">
            {/* Layered protocol nodes & handshake lines */}
            <path
              d="M110 230 L240 140 L390 190 L530 105"
              stroke={palette.secondaryHex}
              strokeOpacity="0.55"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            <path
              d="M110 130 L240 220 L390 120 L530 235"
              stroke={palette.accentHex}
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            {[
              [110, 130],
              [110, 230],
              [240, 140],
              [240, 220],
              [390, 120],
              [390, 190],
              [530, 105],
              [530, 235],
            ].map(([cx, cy], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r="14" fill="rgba(6,11,25,0.75)" stroke={idx % 2 === 0 ? palette.accentHex : palette.secondaryHex} strokeOpacity="0.7" strokeWidth="1.5" />
                <circle cx={cx} cy={cy} r="3.5" fill={idx % 2 === 0 ? palette.accentHex : palette.secondaryHex} />
              </g>
            ))}
            <rect x="200" y="255" width="240" height="44" rx="10" fill="rgba(6,11,25,0.72)" stroke="rgba(255,255,255,0.12)" />
            <text x="220" y="282" fill="rgba(226,232,240,0.78)" fontFamily="ui-monospace, SFMono-Regular, monospace" fontSize="12">
              250 2.1.5 OK  •  SPF/DKIM/DMARC
            </text>
          </g>
        ) : category === 'Cold Outreach' ? (
          <g opacity="0.92">
            {/* Concentric delivery radar rings & flight arcs */}
            <circle cx="320" cy="180" r="140" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
            <circle cx="320" cy="180" r="98" stroke={palette.accentHex} strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="4 6" />
            <circle cx="320" cy="180" r="56" stroke={palette.secondaryHex} strokeOpacity="0.45" strokeWidth="1.5" />
            <path d="M120 260 Q 260 65, 520 110" stroke={palette.accentHex} strokeWidth="2" strokeOpacity="0.75" fill="none" />
            <path d="M140 100 Q 340 285, 515 245" stroke={palette.secondaryHex} strokeWidth="1.5" strokeOpacity="0.55" fill="none" strokeDasharray="5 5" />
            <rect x="268" y="148" width="104" height="64" rx="14" fill="rgba(6,11,25,0.8)" stroke="rgba(255,255,255,0.16)" />
            <path d="M286 168 L320 190 L354 168" stroke={palette.secondaryHex} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="520" cy="110" r="5" fill={palette.accentHex} />
            <circle cx="120" cy="260" r="4" fill={palette.secondaryHex} />
          </g>
        ) : category === 'B2B Growth' ? (
          <g opacity="0.92">
            {/* Clean ascending vector bars & trend curve */}
            {[
              { x: 120, h: 68 },
              { x: 190, h: 102 },
              { x: 260, h: 90 },
              { x: 330, h: 142 },
              { x: 400, h: 175 },
              { x: 470, h: 215 },
            ].map((bar, idx) => (
              <rect
                key={idx}
                x={bar.x}
                y={290 - bar.h}
                width="42"
                height={bar.h}
                rx="8"
                fill={idx >= 4 ? palette.accentHex : 'rgba(255,255,255,0.08)'}
                fillOpacity={idx >= 4 ? 0.35 + idx * 0.05 : 1}
                stroke={idx >= 4 ? palette.accentHex : 'rgba(255,255,255,0.1)'}
                strokeOpacity={idx >= 4 ? 0.7 : 1}
              />
            ))}
            <path
              d="M141 210 L211 174 L281 186 L351 132 L421 98 L491 58"
              stroke={palette.secondaryHex}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {[
              [141, 210],
              [211, 174],
              [281, 186],
              [351, 132],
              [421, 98],
              [491, 58],
            ].map(([cx, cy], idx) => (
              <circle key={idx} cx={cx} cy={cy} r="4.5" fill="#060B19" stroke={palette.secondaryHex} strokeWidth="2" />
            ))}
          </g>
        ) : (
          <g opacity="0.92">
            {/* Deliverability: geometric shield prism & verified signal waves */}
            <circle cx="320" cy="180" r="132" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            <circle cx="320" cy="180" r="94" stroke={palette.accentHex} strokeOpacity="0.28" strokeWidth="1.5" />
            <line x1="80" y1="180" x2="225" y2="180" stroke={palette.secondaryHex} strokeOpacity="0.35" strokeDasharray="4 5" />
            <line x1="415" y1="180" x2="560" y2="180" stroke={palette.secondaryHex} strokeOpacity="0.35" strokeDasharray="4 5" />
            <path
              d="M320 100 L386 128 V178 C386 222 356 254 320 268 C284 254 254 222 254 178 V128 Z"
              fill="rgba(6,11,25,0.78)"
              stroke={palette.accentHex}
              strokeOpacity="0.7"
              strokeWidth="2"
            />
            <path
              d="M294 182 L312 200 L350 160"
              stroke={palette.secondaryHex}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
      </svg>

      {/* Subtle top-left editorial hairline label */}
      {!compact && (
        <div className="relative z-10 flex items-center justify-between p-4 sm:p-5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.14em] bg-black/35 backdrop-blur-md border border-white/10 text-slate-200">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: palette.accentHex }}
            />
            {category}
          </span>
          <span className="text-[10px] font-mono tracking-[0.16em] uppercase text-white/35">
            GHOSTLEAD / LAB
          </span>
        </div>
      )}

      {/* Bottom inner vignette */}
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent pointer-events-none" />
    </div>
  );
}

export default BlogCoverGraphic;
