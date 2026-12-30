/**
 * Minimal, light-mode documentation-style technical preview block for GhostLead
 * blog articles. Renders calm monospace protocol/DNS snippets on a #F8FAFC
 * canvas without dark gradients, glowing nodes, or stock icons.
 */
const THEME_ACCENTS = {
  indigo: {
    bar: '#2563EB',
    dot: '#2563EB',
    tag: 'text-blue-700 bg-blue-50 border-blue-200/80',
    accentText: 'text-[#1D4ED8]',
    okText: 'text-emerald-700',
  },
  emerald: {
    bar: '#059669',
    dot: '#059669',
    tag: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
    accentText: 'text-emerald-700',
    okText: 'text-emerald-700',
  },
  slate: {
    bar: '#475569',
    dot: '#64748B',
    tag: 'text-slate-700 bg-slate-100 border-slate-200',
    accentText: 'text-[#334155]',
    okText: 'text-emerald-700',
  },
  cyan: {
    bar: '#0284C7',
    dot: '#0284C7',
    tag: 'text-sky-700 bg-sky-50 border-sky-200/80',
    accentText: 'text-sky-700',
    okText: 'text-emerald-700',
  },
  violet: {
    bar: '#6D28D9',
    dot: '#7C3AED',
    tag: 'text-violet-700 bg-violet-50 border-violet-200/80',
    accentText: 'text-violet-700',
    okText: 'text-emerald-700',
  },
  obsidian: {
    bar: '#0F172A',
    dot: '#0F172A',
    tag: 'text-slate-800 bg-slate-100 border-slate-300/80',
    accentText: 'text-[#0F172A]',
    okText: 'text-emerald-700',
  },
};

function getPreviewSpec(category) {
  switch (category) {
    case 'SMTP & DNS':
      return {
        filename: 'smtp-session.log',
        badge: 'RFC 5321',
        lines: [
          { prefix: '$', text: 'dig +short MX example-corp.com', tone: 'cmd' },
          { prefix: ' ', text: '10 aspmx.l.google.com.', tone: 'muted' },
          { prefix: 'S', text: '220 mx.example-corp.com ESMTP ready', tone: 'muted' },
          { prefix: 'C', text: 'EHLO verifier.ghostlead.co', tone: 'normal' },
          { prefix: 'C', text: 'RCPT TO:<canary-8f3d9a@example-corp.com>', tone: 'normal' },
          { prefix: 'S', text: '250 2.1.5 accepted (catch_all=true)', tone: 'accent' },
          { prefix: 'C', text: 'RSET && QUIT', tone: 'muted' },
        ],
      };
    case 'Cold Outreach':
      return {
        filename: 'sending-policy.json',
        badge: 'Warmup',
        lines: [
          { prefix: ' ', text: '{', tone: 'muted' },
          { prefix: ' ', text: '  "domain": "mail.example-corp.com",', tone: 'normal' },
          { prefix: ' ', text: '  "daily_limit": 120,', tone: 'normal' },
          { prefix: ' ', text: '  "dkim_aligned": true,', tone: 'ok' },
          { prefix: ' ', text: '  "bounce_rate_7d": 0.004,', tone: 'ok' },
          { prefix: ' ', text: '  "pause_on_catch_all": true', tone: 'accent' },
          { prefix: ' ', text: '}', tone: 'muted' },
        ],
      };
    case 'B2B Growth':
      return {
        filename: 'hygiene-summary.yaml',
        badge: 'Pipeline',
        lines: [
          { prefix: ' ', text: 'batch_size: 10000', tone: 'normal' },
          { prefix: ' ', text: 'mx_resolved: 9942', tone: 'normal' },
          { prefix: ' ', text: 'status:', tone: 'muted' },
          { prefix: ' ', text: '  verified: 7814        # safe to send', tone: 'ok' },
          { prefix: ' ', text: '  catch_all: 1420       # score separately', tone: 'accent' },
          { prefix: ' ', text: '  role_or_disposable: 318', tone: 'muted' },
          { prefix: ' ', text: '  suppressed_invalid: 448', tone: 'muted' },
        ],
      };
    default:
      return {
        filename: 'dns-auth-check.txt',
        badge: 'DNS TXT',
        lines: [
          { prefix: '$', text: 'dig +short TXT example-corp.com', tone: 'cmd' },
          { prefix: ' ', text: '"v=spf1 include:_spf.google.com ~all"', tone: 'normal' },
          { prefix: '$', text: 'dig +short TXT _dmarc.example-corp.com', tone: 'cmd' },
          { prefix: ' ', text: '"v=DMARC1; p=reject; pct=100; adkim=s"', tone: 'ok' },
          { prefix: ' ', text: 'tls_version: TLSv1.3 (STARTTLS)', tone: 'muted' },
          { prefix: ' ', text: 'alignment: spf=pass dkim=pass', tone: 'accent' },
        ],
      };
  }
}

export function BlogCoverGraphic({
  theme = 'slate',
  category = 'Deliverability',
  className = '',
  compact = false,
}) {
  const accent = THEME_ACCENTS[theme] || THEME_ACCENTS.slate;

  if (compact) {
    return (
      <div
        className={`relative w-full overflow-hidden bg-[#F8FAFC] flex flex-col justify-between ${className}`}
        aria-hidden="true"
      >
        <div
          className="h-1 w-full shrink-0"
          style={{ backgroundColor: accent.bar }}
        />
        <div className="flex-1 px-2.5 py-2 flex flex-col justify-center">
          <div className="rounded border border-[#E2E8F0] bg-white px-2 py-1.5 space-y-1">
            <div className="flex items-center gap-1.5">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: accent.dot }}
              />
              <span className="h-1 w-10 rounded-full bg-slate-300/90" />
            </div>
            <div className="h-1 w-14 rounded-full bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  const spec = getPreviewSpec(category);

  return (
    <div
      className={`relative w-full bg-[#F8FAFC] flex items-center justify-center p-6 sm:p-8 lg:p-10 ${className}`}
      aria-hidden="true"
    >
      <div className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {/* Minimal documentation block header */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: accent.dot }}
            />
            <span className="font-mono text-[11px] font-medium text-[#475569] truncate">
              {spec.filename}
            </span>
          </div>
          <span
            className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-medium border ${accent.tag}`}
          >
            {spec.badge}
          </span>
        </div>

        {/* Clean monospace snippet body */}
        <div className="px-4 py-4 font-mono text-[11.5px] sm:text-[12px] leading-[1.7] overflow-hidden">
          {spec.lines.map((line, index) => {
            const lineToneClass =
              line.tone === 'cmd'
                ? 'text-[#0F172A] font-medium'
                : line.tone === 'ok'
                ? accent.okText
                : line.tone === 'accent'
                ? `${accent.accentText} font-medium`
                : line.tone === 'normal'
                ? 'text-[#334155]'
                : 'text-[#64748B]';

            return (
              <div
                key={index}
                className="flex items-baseline gap-2.5 whitespace-pre truncate"
              >
                <span className="w-3 text-right select-none text-[10.5px] text-slate-400 shrink-0">
                  {line.prefix}
                </span>
                <span className={`truncate ${lineToneClass}`}>{line.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default BlogCoverGraphic;
