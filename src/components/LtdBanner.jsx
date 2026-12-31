import { CHROME_EXTENSION_URL } from '../lib/constants';
import { ChromeIcon } from './ChromeIcon';

export default function LtdBanner() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 sm:px-6 py-20 sm:py-24 scroll-mt-24 sm:scroll-mt-28">
      <div className="relative overflow-hidden rounded-3xl border border-blue-500/40 bg-slate-900 px-6 py-12 sm:px-12 sm:py-16 text-center shadow-[0_30px_80px_rgba(59,130,246,0.25)]">
        {/* Soft decorative glow */}
        <div
          className="absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-blue-500/20 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-3xl mx-auto space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Ready to verify your next outbound list?
          </h2>

          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
            Connect to GhostLead and verify corporate mailboxes with real-time SMTP and DNS checks before you hit send.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="https://app.ghostlead.co"
              className="w-full sm:w-auto inline-flex items-center justify-center bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold px-6 py-3.5 rounded-xl shadow-lg shadow-blue-500/25 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 cursor-pointer"
            >
              Start Free on GhostLead →
            </a>
            <a
              href={CHROME_EXTENSION_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border border-white/20 bg-white/5 hover:bg-white/10 hover:border-white/30 text-white font-semibold px-6 py-3.5 rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 cursor-pointer"
            >
              <ChromeIcon className="w-4 h-4 text-slate-200 flex-shrink-0" />
              <span>Add to Chrome</span>
            </a>
          </div>

          <div className="flex flex-wrap justify-center gap-3 mt-6">
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200">
              ✓ Non-Expiring Credits
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200">
              ✓ Zero-Bounce Protection
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200">
              ✓ Instant Access
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export { LtdBanner };
