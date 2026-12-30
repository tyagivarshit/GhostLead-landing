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
    <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden animate-pulse shadow-xs">
      <div className="aspect-[16/9] bg-slate-100" />
      <div className="p-6 space-y-3">
        <div className="h-4 w-24 rounded-full bg-slate-200/70" />
        <div className="h-5 w-4/5 rounded bg-slate-200/80" />
        <div className="h-4 w-full rounded bg-slate-100" />
        <div className="h-4 w-2/3 rounded bg-slate-100" />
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
    <div className="min-h-screen w-full bg-[#F8FAFC] text-[#0F172A] relative overflow-hidden">
      {/* Subtle architectural grid & soft royal-blue light wash */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.08),_transparent_70%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #0F172A 1px, transparent 1px), linear-gradient(to bottom, #0F172A 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24">
        {/* Editorial Hero Header */}
        <header className="max-w-3xl pt-4 pb-10 sm:pb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-[#2563EB] text-xs font-mono uppercase tracking-[0.12em] mb-6 shadow-2xs">
            <BookOpen className="w-3.5 h-3.5" />
            <span>GhostLead Engineering Publication</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-[1.12]">
            GhostLead Insights: Email Deliverability, SMTP Engineering &amp; B2B Growth
          </h1>

          <p className="mt-5 text-base sm:text-lg text-[#475569] leading-relaxed max-w-2xl">
            Production playbooks on mailbox verification, SPF/DKIM/DMARC architecture, catch-all detection, and zero-bounce outbound infrastructure.
          </p>
        </header>

        {/* Category Filter Pills */}
        <div
          className="flex flex-wrap items-center gap-2 pb-10 border-b border-[#E2E8F0]"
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
                    ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-sm'
                    : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-slate-100 hover:text-[#0F172A] hover:border-slate-300'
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
              <div className="rounded-3xl border border-[#E2E8F0] bg-white h-80 animate-pulse shadow-xs" />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <ArticleCardSkeleton />
                <ArticleCardSkeleton />
                <ArticleCardSkeleton />
              </div>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center shadow-xs">
              <p className="text-sm text-amber-900 font-medium">{error}</p>
              <p className="text-xs text-amber-700 mt-2">
                Confirm the Supabase <code className="font-mono text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">blog_posts</code> migration and API environment variables are configured.
              </p>
            </div>
          ) : !featuredPost ? (
            <div className="rounded-3xl border border-[#E2E8F0] bg-white px-6 py-16 text-center shadow-xs">
              <Sparkles className="w-8 h-8 text-[#2563EB] mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-[#0F172A]">
                {activeCategory === 'All'
                  ? 'First editorial deep-dives arriving soon'
                  : `No published articles in ${activeCategory} yet`}
              </h2>
              <p className="text-sm text-[#475569] mt-2 max-w-md mx-auto">
                Our engineering team is preparing technical guides on SMTP handshake verification and inbox placement.
              </p>
              {activeCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => setActiveCategory('All')}
                  className="mt-6 px-4 py-2 rounded-full text-xs font-medium bg-[#0F172A] hover:bg-slate-800 text-white transition-colors cursor-pointer shadow-xs"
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
                className="group block rounded-3xl overflow-hidden border border-[#E2E8F0] bg-white hover:border-blue-300 transition-all duration-300 shadow-[0_10px_35px_-12px_rgba(15,23,42,0.08)] hover:shadow-[0_20px_50px_-15px_rgba(37,99,235,0.14)]"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <div className="lg:col-span-7 overflow-hidden">
                    <BlogCoverGraphic
                      theme={featuredPost.cover_theme}
                      category={featuredPost.category}
                      className="h-full min-h-[240px] sm:min-h-[320px] aspect-[16/9] lg:aspect-auto transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-white">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5 mb-4">
                        {featuredPost.is_featured && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-[#2563EB] text-white border border-[#2563EB]">
                            Featured
                          </span>
                        )}
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                            CATEGORY_STYLES[featuredPost.category] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {featuredPost.category}
                        </span>
                      </div>

                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] leading-snug group-hover:text-[#2563EB] transition-colors">
                        {featuredPost.title}
                      </h2>

                      <p className="mt-4 text-sm sm:text-base text-[#475569] leading-relaxed line-clamp-3">
                        {featuredPost.excerpt}
                      </p>
                    </div>

                    <div className="mt-8 pt-5 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
                      <div className="text-xs text-slate-500 space-y-1">
                        <div className="font-semibold text-[#0F172A]">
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
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] group-hover:text-[#1D4ED8] group-hover:translate-x-0.5 transition-all shrink-0">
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
                    <h2 className="text-lg font-semibold text-[#0F172A] tracking-tight">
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
                        className="group flex flex-col rounded-2xl overflow-hidden border border-[#E2E8F0] bg-white hover:border-blue-300 shadow-[0_4px_20px_-8px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_40px_-14px_rgba(15,23,42,0.12)] transition-all duration-300"
                      >
                        <div className="overflow-hidden border-b border-[#E2E8F0]">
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
                                'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {post.category}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
                              <Clock className="w-3 h-3" />
                              {post.read_time_minutes}m
                            </span>
                          </div>

                          <h3 className="text-lg font-semibold text-[#0F172A] leading-snug group-hover:text-[#2563EB] transition-colors">
                            {post.title}
                          </h3>

                          <p className="mt-2.5 text-sm text-[#475569] leading-relaxed line-clamp-3 flex-1">
                            {post.excerpt}
                          </p>

                          <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-slate-500">
                            <span className="truncate pr-2 font-medium text-slate-700">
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
