import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, BookOpen, Calendar, Sparkles } from 'lucide-react';
import {
  BLOG_CATEGORY_FILTERS,
  CATEGORY_STYLES,
  DEFAULT_AUTHOR_NAME,
  SITE_ORIGIN,
} from '../../lib/blogConfig';
import { fetchPublishedPosts } from '../../lib/blogApi';
import { formatBlogDate } from '../../lib/blogUtils';
import { useBlogSeo } from '../../lib/blogSeo';
import { BlogCoverGraphic } from './BlogCoverGraphic';

function ArticleCardSkeleton() {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] overflow-hidden animate-pulse">
      <div className="aspect-[16/9] bg-white/[0.04]" />
      <div className="p-6 space-y-3">
        <div className="h-4 w-24 rounded-full bg-white/[0.06]" />
        <div className="h-5 w-4/5 rounded bg-white/[0.06]" />
        <div className="h-4 w-full rounded bg-white/[0.04]" />
        <div className="h-4 w-2/3 rounded bg-white/[0.04]" />
      </div>
    </div>
  );
}

export function BlogIndexPage({ onOpenPost }) {
  const [posts, setPosts] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useBlogSeo({
    title: 'GhostLead Insights — Email Deliverability, SMTP Engineering & B2B Growth',
    description:
      'Technical deep-dives on email deliverability, real-time SMTP verification, DNS authentication, and outbound B2B growth from the GhostLead engineering team.',
    canonicalUrl: `${SITE_ORIGIN}/blog`,
    ogType: 'website',
    robots: 'index, follow',
  });

  useEffect(() => {
    let active = true;
    fetchPublishedPosts()
      .then((data) => {
        if (!active) return;
        setPosts(data);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to load articles right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredPosts = useMemo(() => {
    if (activeCategory === 'All') return posts;
    return posts.filter((post) => post.category === activeCategory);
  }, [posts, activeCategory]);

  const featuredPost = useMemo(() => {
    if (filteredPosts.length === 0) return null;
    return filteredPosts.find((p) => p.is_featured) || filteredPosts[0];
  }, [filteredPosts]);

  const gridPosts = useMemo(() => {
    if (!featuredPost) return [];
    return filteredPosts.filter((p) => p.id !== featuredPost.id);
  }, [filteredPosts, featuredPost]);

  const handleOpenPost = (e, slug) => {
    e.preventDefault();
    if (typeof onOpenPost === 'function') {
      onOpenPost(slug);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#060B19] text-slate-100 relative overflow-hidden">
      {/* Subtle architectural grid & ambient light */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.22),_transparent_68%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24">
        {/* Editorial Hero Header */}
        <header className="max-w-3xl pt-4 pb-10 sm:pb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-400/25 text-indigo-300 text-xs font-mono uppercase tracking-[0.12em] mb-6">
            <BookOpen className="w-3.5 h-3.5" />
            <span>GhostLead Engineering Publication</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]">
            GhostLead Insights: Email Deliverability, SMTP Engineering &amp; B2B Growth
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-400 leading-relaxed max-w-2xl">
            Production playbooks on mailbox verification, SPF/DKIM/DMARC architecture, catch-all detection, and zero-bounce outbound infrastructure.
          </p>
        </header>

        {/* Category Filter Pills */}
        <div
          className="flex flex-wrap items-center gap-2 pb-10 border-b border-white/[0.08]"
          role="tablist"
          aria-label="Filter articles by category"
        >
          {BLOG_CATEGORY_FILTERS.map((category) => {
            const isActive = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(category)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-white text-[#060B19] border-white shadow-sm'
                    : 'bg-white/[0.03] text-slate-300 border-white/[0.1] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        <div className="mt-10 sm:mt-12">
          {loading ? (
            <div className="space-y-10">
              <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] h-80 animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <ArticleCardSkeleton />
                <ArticleCardSkeleton />
                <ArticleCardSkeleton />
              </div>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-8 text-center">
              <p className="text-sm text-amber-200 font-medium">{error}</p>
              <p className="text-xs text-slate-400 mt-2">
                Confirm the Supabase <code className="font-mono text-slate-300">blog_posts</code> migration and API environment variables are configured.
              </p>
            </div>
          ) : !featuredPost ? (
            <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] px-6 py-16 text-center">
              <Sparkles className="w-8 h-8 text-indigo-400 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-white">
                {activeCategory === 'All'
                  ? 'First editorial deep-dives arriving soon'
                  : `No published articles in ${activeCategory} yet`}
              </h2>
              <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
                Our engineering team is preparing technical guides on SMTP handshake verification and inbox placement.
              </p>
              {activeCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => setActiveCategory('All')}
                  className="mt-6 px-4 py-2 rounded-full text-xs font-medium bg-white/10 hover:bg-white/15 text-white border border-white/15 transition-colors cursor-pointer"
                >
                  View all categories
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-12">
              {/* Featured Article Card */}
              <a
                href={`/blog/${featuredPost.slug}`}
                onClick={(e) => handleOpenPost(e, featuredPost.slug)}
                className="group block rounded-3xl overflow-hidden border border-white/[0.1] bg-[#0B1120]/90 hover:border-indigo-400/40 transition-all duration-300 shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <div className="lg:col-span-7 overflow-hidden">
                    <BlogCoverGraphic
                      theme={featuredPost.cover_theme}
                      category={featuredPost.category}
                      className="h-full min-h-[240px] sm:min-h-[320px] aspect-[16/9] lg:aspect-auto transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5 mb-4">
                        {featuredPost.is_featured && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                            Featured
                          </span>
                        )}
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                            CATEGORY_STYLES[featuredPost.category] ||
                            'bg-white/10 text-slate-300 border-white/15'
                          }`}
                        >
                          {featuredPost.category}
                        </span>
                      </div>

                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-snug group-hover:text-indigo-200 transition-colors">
                        {featuredPost.title}
                      </h2>

                      <p className="mt-4 text-sm sm:text-base text-slate-400 leading-relaxed line-clamp-3">
                        {featuredPost.excerpt}
                      </p>
                    </div>

                    <div className="mt-8 pt-5 border-t border-white/[0.08] flex items-center justify-between gap-4">
                      <div className="text-xs text-slate-400 space-y-1">
                        <div className="font-medium text-slate-200">
                          {featuredPost.author_name || DEFAULT_AUTHOR_NAME}
                        </div>
                        <div className="flex items-center gap-3 text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatBlogDate(featuredPost.published_at || featuredPost.created_at)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {featuredPost.read_time_minutes} min read
                          </span>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-300 group-hover:text-indigo-200 group-hover:translate-x-0.5 transition-all shrink-0">
                        Read
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                </div>
              </a>

              {/* Responsive 3-Column Article Grid */}
              {gridPosts.length > 0 && (
                <section aria-label="Latest articles">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-lg font-semibold text-white tracking-tight">
                      Latest Publications
                    </h2>
                    <span className="text-xs font-mono text-slate-500">
                      {gridPosts.length} {gridPosts.length === 1 ? 'article' : 'articles'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {gridPosts.map((post) => (
                      <a
                        key={post.id}
                        href={`/blog/${post.slug}`}
                        onClick={(e) => handleOpenPost(e, post.slug)}
                        className="group flex flex-col rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0B1120]/80 hover:border-indigo-400/35 hover:bg-[#0D1528] transition-all duration-300"
                      >
                        <div className="overflow-hidden border-b border-white/[0.06]">
                          <BlogCoverGraphic
                            theme={post.cover_theme}
                            category={post.category}
                            className="aspect-[16/9] transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                        </div>
                        <div className="p-6 flex flex-col flex-1">
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                                CATEGORY_STYLES[post.category] ||
                                'bg-white/10 text-slate-300 border-white/15'
                              }`}
                            >
                              {post.category}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
                              <Clock className="w-3 h-3" />
                              {post.read_time_minutes}m
                            </span>
                          </div>

                          <h3 className="text-lg font-semibold text-white leading-snug group-hover:text-indigo-200 transition-colors">
                            {post.title}
                          </h3>

                          <p className="mt-2.5 text-sm text-slate-400 leading-relaxed line-clamp-3 flex-1">
                            {post.excerpt}
                          </p>

                          <div className="mt-6 pt-4 border-t border-white/[0.07] flex items-center justify-between text-xs text-slate-500">
                            <span className="truncate pr-2 text-slate-300">
                              {post.author_name || DEFAULT_AUTHOR_NAME}
                            </span>
                            <span className="shrink-0">
                              {formatBlogDate(post.published_at || post.created_at)}
                            </span>
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default BlogIndexPage;
