import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 animate-pulse flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="h-5 w-24 rounded-md bg-slate-100" />
        <div className="h-4 w-16 rounded bg-slate-100" />
      </div>
      <div className="h-5 w-4/5 rounded bg-slate-200/80" />
      <div className="h-5 w-3/5 rounded bg-slate-200/70 mt-2" />
      <div className="h-3.5 w-full rounded bg-slate-100 mt-4" />
      <div className="h-3.5 w-5/6 rounded bg-slate-100 mt-2" />
      <div className="mt-8 pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
        <div className="h-3.5 w-32 rounded bg-slate-100" />
        <div className="h-3.5 w-20 rounded bg-slate-100" />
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
    <div className="min-h-screen w-full text-[#0F172A]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-24">
        {/* Hero Header */}
        <header className="text-center max-w-3xl mx-auto pt-4 sm:pt-6 pb-8">
          <h1 className="text-3xl sm:text-[clamp(1.85rem,3.6vw,2.5rem)] font-bold tracking-tight text-[#0F172A] leading-[1.15]">
            GhostLead Insights.
            <span className="block mt-1.5 text-[#475569] font-normal">
              Email deliverability &amp; SMTP engineering.
            </span>
          </h1>

          <p className="mt-4 sm:mt-5 text-base sm:text-[17px] text-[#475569] leading-relaxed max-w-2xl mx-auto">
            Practical guides on mailbox verification, SPF/DKIM/DMARC, catch-all detection, and keeping sending domains healthy.
          </p>
        </header>

        {/* Category Filter Tabs */}
        <div
          className="flex flex-wrap items-center justify-center gap-2 pb-8 border-b border-[#E2E8F0]"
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
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer border ${
                  isActive
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-slate-300 hover:text-[#0F172A]'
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
              <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden animate-pulse">
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <div className="lg:col-span-6 h-64 lg:h-80 bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-[#E2E8F0]" />
                  <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                    <div>
                      <div className="h-5 w-24 rounded-md bg-slate-100 mb-5" />
                      <div className="h-7 w-11/12 rounded bg-slate-200/80" />
                      <div className="h-7 w-3/4 rounded bg-slate-200/70 mt-2.5" />
                      <div className="h-4 w-full rounded bg-slate-100 mt-5" />
                      <div className="h-4 w-5/6 rounded bg-slate-100 mt-2" />
                    </div>
                    <div className="mt-8 pt-5 border-t border-[#E2E8F0] flex items-center justify-between">
                      <div className="h-4 w-40 rounded bg-slate-100" />
                      <div className="h-4 w-16 rounded bg-slate-100" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <ArticleCardSkeleton />
                <ArticleCardSkeleton />
                <ArticleCardSkeleton />
              </div>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-8 text-center">
              <p className="text-sm text-amber-900 font-medium">{error}</p>
              <p className="text-xs text-amber-700 mt-2">
                Confirm the Supabase <code className="font-mono text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">blog_posts</code> migration and API environment variables are configured.
              </p>
            </div>
          ) : !featuredPost ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white px-6 py-16 text-center">
              <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-3">
                No articles found
              </p>
              <h2 className="text-xl font-semibold text-[#0F172A] tracking-tight">
                {activeCategory === 'All'
                  ? 'First editorial deep-dives arriving soon'
                  : `No published articles in ${activeCategory} yet`}
              </h2>
              <p className="text-sm text-[#475569] mt-2 max-w-md mx-auto leading-relaxed">
                Our engineering team is preparing technical guides on SMTP handshake verification and inbox placement.
              </p>
              {activeCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => setActiveCategory('All')}
                  className="mt-6 px-4 py-2 rounded-lg text-xs font-medium bg-[#0F172A] hover:bg-slate-800 text-white transition-colors cursor-pointer"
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
                className="group block rounded-xl overflow-hidden border border-[#E2E8F0] bg-white hover:border-slate-300 transition-colors duration-200"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <div className="lg:col-span-6 border-b lg:border-b-0 lg:border-r border-[#E2E8F0] bg-[#F8FAFC] flex">
                    <BlogCoverGraphic
                      theme={featuredPost.cover_theme}
                      category={featuredPost.category}
                      className="flex-1 min-h-[240px] sm:min-h-[280px]"
                    />
                  </div>
                  <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-white">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-medium border ${
                              CATEGORY_STYLES[featuredPost.category] ||
                              'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {featuredPost.category}
                          </span>
                          {featuredPost.is_featured && (
                            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                              Featured
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-mono text-slate-500">
                          {featuredPost.read_time_minutes} min read
                        </span>
                      </div>

                      <h2 className="text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-[#0F172A] leading-snug group-hover:text-[#2563EB] transition-colors">
                        {featuredPost.title}
                      </h2>

                      <p className="mt-3.5 text-sm sm:text-[15px] text-[#475569] leading-relaxed line-clamp-3">
                        {featuredPost.excerpt}
                      </p>
                    </div>

                    <div className="mt-8 pt-5 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 min-w-0">
                        <span className="font-medium text-[#0F172A] truncate">
                          {featuredPost.author_name || DEFAULT_AUTHOR_NAME}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="shrink-0">
                          {formatBlogDate(featuredPost.published_at || featuredPost.created_at)}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] shrink-0">
                        Read
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </a>

              {/* Responsive 3-Column Typography-First Article Grid */}
              {gridPosts.length > 0 && (
                <section aria-label="Latest articles">
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-base font-semibold text-[#0F172A] tracking-tight">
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
                        className="group flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-6 hover:border-slate-300 transition-colors duration-200"
                      >
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-medium border ${
                              CATEGORY_STYLES[post.category] ||
                              'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {post.category}
                          </span>
                          <span className="text-xs font-mono text-slate-500 shrink-0">
                            {post.read_time_minutes} min read
                          </span>
                        </div>

                        <h3 className="text-lg font-semibold text-[#0F172A] tracking-tight leading-snug line-clamp-3 group-hover:text-[#2563EB] transition-colors">
                          {post.title}
                        </h3>

                        <p className="mt-2.5 text-sm text-[#475569] leading-relaxed line-clamp-3 flex-1">
                          {post.excerpt}
                        </p>

                        <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-3 text-xs text-slate-500">
                          <span className="truncate font-medium text-[#334155]">
                            {post.author_name || DEFAULT_AUTHOR_NAME}
                          </span>
                          <span className="shrink-0">
                            {formatBlogDate(post.published_at || post.created_at)}
                          </span>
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
