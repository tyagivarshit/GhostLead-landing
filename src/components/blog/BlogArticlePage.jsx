import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Link2,
  List,
  ShieldCheck,
} from 'lucide-react';
import {
  CATEGORY_STYLES,
  DEFAULT_AUTHOR_NAME,
  SITE_ORIGIN,
} from '../../lib/blogConfig';
import { fetchPublishedPostBySlug } from '../../lib/blogApi';
import { extractHeadings } from '../../lib/blogMarkdown';
import { buildArticleJsonLd, formatBlogDate } from '../../lib/blogUtils';
import { useBlogSeo } from '../../lib/blogSeo';
import { BlogCoverGraphic } from './BlogCoverGraphic';
import { MarkdownRenderer } from './MarkdownRenderer';

export function BlogArticlePage({ slug, onBackToBlog }) {
  const [result, setResult] = useState({ slug: '', post: null, notFound: false, error: '' });
  const [copied, setCopied] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState('');

  useEffect(() => {
    let active = true;
    fetchPublishedPostBySlug(slug)
      .then((data) => {
        if (!active) return;
        setResult({ slug, post: data || null, notFound: !data, error: '' });
      })
      .catch((err) => {
        if (!active) return;
        setResult({
          slug,
          post: null,
          notFound: false,
          error: err?.message || 'Unable to load article.',
        });
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const loading = result.slug !== slug;
  const post = loading ? null : result.post;
  const notFound = loading ? false : result.notFound;
  const error = loading ? '' : result.error;

  const headings = useMemo(
    () => (post?.content_markdown ? extractHeadings(post.content_markdown) : []),
    [post]
  );

  const jsonLd = useMemo(() => (post ? buildArticleJsonLd(post) : null), [post]);
  const canonicalUrl = `${SITE_ORIGIN}/blog/${post?.slug || slug}`;

  useBlogSeo({
    title: post
      ? `${post.title} — GhostLead Blog`
      : notFound
      ? 'Article Not Found — GhostLead Blog'
      : 'Loading Article — GhostLead Blog',
    description:
      post?.meta_description ||
      post?.excerpt ||
      'Technical email deliverability and SMTP engineering research from GhostLead.',
    canonicalUrl,
    ogType: post ? 'article' : 'website',
    robots: notFound ? 'noindex, follow' : 'index, follow',
    jsonLd,
  });

  // Track active heading in Table of Contents
  useEffect(() => {
    if (headings.length === 0 || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveHeadingId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 }
    );

    for (const h of headings) {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [headings]);

  const handleBack = (e) => {
    e.preventDefault();
    if (typeof onBackToBlog === 'function') {
      onBackToBlog();
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const encodedUrl = encodeURIComponent(canonicalUrl);
  const encodedTitle = encodeURIComponent(post?.title || 'GhostLead Blog');
  const xShareUrl = `https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`;
  const linkedInShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-white text-[#0F172A]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 pb-24 animate-pulse space-y-6">
          <div className="h-4 w-28 rounded bg-slate-200/70" />
          <div className="h-10 w-3/4 rounded bg-slate-200/80" />
          <div className="h-5 w-1/2 rounded bg-slate-100" />
          <div className="aspect-[16/8] rounded-3xl bg-slate-100" />
          <div className="space-y-3 pt-4">
            <div className="h-4 w-full rounded bg-slate-100" />
            <div className="h-4 w-11/12 rounded bg-slate-100" />
            <div className="h-4 w-4/5 rounded bg-slate-100" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || error || !post) {
    return (
      <div className="min-h-screen w-full bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center px-4 py-24">
        <div className="max-w-md w-full rounded-3xl border border-[#E2E8F0] bg-white p-8 sm:p-10 text-center shadow-[0_16px_45px_-16px_rgba(15,23,42,0.1)]">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-[#2563EB] font-mono font-bold text-sm mb-5">
            404
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            {error ? 'Unable to load article' : 'Article not found'}
          </h1>
          <p className="mt-3 text-sm text-[#475569] leading-relaxed">
            {error
              ? error
              : 'This article either does not exist, was moved, or is still saved as a draft.'}
          </p>
          <a
            href="/blog"
            onClick={handleBack}
            className="mt-7 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to GhostLead Blog</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white text-[#0F172A] relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.06),_transparent_70%)]"
        aria-hidden="true"
      />

      <article className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24">
        {/* Back link */}
        <div className="mb-8">
          <a
            href="/blog"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-500 hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All articles</span>
          </a>
        </div>

        {/* Article Header */}
        <header className="max-w-[740px]">
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <span
              className={`inline-flex px-3 py-1 rounded-full text-xs font-medium border ${
                CATEGORY_STYLES[post.category] ||
                'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {post.category}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              {post.read_time_minutes} min read
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#0F172A] leading-[1.14]">
            {post.title}
          </h1>

          <p className="mt-5 text-lg text-[#475569] leading-relaxed">
            {post.excerpt}
          </p>

          {/* Author, Date & Share Bar */}
          <div className="mt-7 pt-5 pb-1 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm">
              <span className="font-semibold text-[#0F172A]">
                {post.author_name || DEFAULT_AUTHOR_NAME}
              </span>
              <span className="text-slate-300" aria-hidden="true">•</span>
              <time
                dateTime={post.published_at || post.created_at}
                className="inline-flex items-center gap-1.5 text-slate-500"
              >
                <Calendar className="w-3.5 h-3.5" />
                {formatBlogDate(post.published_at || post.created_at)}
              </time>
            </div>

            {/* Share Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white hover:bg-slate-50 text-slate-600 hover:text-[#0F172A] border border-[#E2E8F0] transition-colors cursor-pointer shadow-2xs"
                aria-label="Copy article link"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Copy link</span>
                  </>
                )}
              </button>
              <a
                href={xShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on X"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white hover:bg-slate-50 text-slate-600 hover:text-[#0F172A] border border-[#E2E8F0] transition-colors shadow-2xs"
              >
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href={linkedInShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on LinkedIn"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white hover:bg-slate-50 text-slate-600 hover:text-[#0F172A] border border-[#E2E8F0] transition-colors shadow-2xs"
              >
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
              </a>
            </div>
          </div>
        </header>

        {/* Hero Geometric Cover */}
        <div className="mt-8 rounded-3xl overflow-hidden border border-[#E2E8F0] shadow-[0_18px_45px_-18px_rgba(15,23,42,0.16)]">
          <BlogCoverGraphic
            theme={post.cover_theme}
            category={post.category}
            className="aspect-[16/9] sm:aspect-[21/9]"
          />
        </div>

        {/* Prose Column + Sticky Desktop TOC */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Distraction-free 740px prose column */}
          <div className="lg:col-span-8 max-w-[740px] w-full">
            <MarkdownRenderer
              content={post.content_markdown}
              emptyMessage="This article has no content yet."
            />

            {/* Subtle Bottom CTA Card */}
            <section className="mt-14 rounded-3xl border border-blue-200/80 bg-gradient-to-br from-blue-50 via-white to-[#F8FAFC] p-7 sm:p-9 shadow-[0_16px_45px_-16px_rgba(37,99,235,0.14)]">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#2563EB] mb-3">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Real-Time SMTP Infrastructure</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
                Verify your email list in real-time with GhostLead
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#475569] leading-relaxed max-w-xl">
                Stop burning sender reputation on stale scrapes and catch-all guesses. Run live mailbox verification directly against recipient mail servers.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="https://app.ghostlead.co"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors shadow-sm shadow-blue-600/20"
                >
                  <span>Open GhostLead App</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
                <a
                  href="/blog"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-medium bg-white text-slate-700 hover:text-[#0F172A] border border-[#E2E8F0] hover:bg-slate-50 transition-colors"
                >
                  <span>Browse more guides</span>
                </a>
              </div>
            </section>
          </div>

          {/* Sticky Table of Contents Sidebar (Desktop) */}
          {headings.length > 0 && (
            <aside
              aria-label="Table of contents"
              className="hidden lg:block lg:col-span-4 sticky top-28"
            >
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-slate-500 mb-4">
                  <List className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>On this page</span>
                </div>
                <nav className="space-y-1.5">
                  {headings.map((h) => {
                    const isActive = activeHeadingId === h.id;
                    return (
                      <a
                        key={h.id}
                        href={`#${h.id}`}
                        className={`block text-[13px] leading-snug py-1 transition-colors border-l-2 ${
                          h.level === 3 ? 'pl-5' : 'pl-3'
                        } ${
                          isActive
                            ? 'border-[#2563EB] text-[#0F172A] font-semibold'
                            : 'border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:border-slate-300'
                        }`}
                      >
                        {h.text}
                      </a>
                    );
                  })}
                </nav>
              </div>
            </aside>
          )}
        </div>
      </article>
    </div>
  );
}

export default BlogArticlePage;
