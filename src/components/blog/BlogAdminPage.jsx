import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  ExternalLink,
  FileText,
  Lock,
  LogOut,
  Plus,
  Save,
  Star,
  Trash2,
  AlertCircle,
  Columns2,
  Code2,
} from 'lucide-react';
import {
  BLOG_CATEGORIES,
  BLOG_COVER_THEMES,
  CATEGORY_STYLES,
  DEFAULT_AUTHOR_NAME,
  SITE_ORIGIN,
} from '../../lib/blogConfig';
import {
  checkAdminBlogSession,
  createAdminBlogPost,
  deleteAdminBlogPost,
  fetchAdminBlogPosts,
  loginAdminBlog,
  logoutAdminBlog,
  updateAdminBlogPost,
} from '../../lib/blogApi';
import {
  estimateReadTime,
  formatBlogDate,
  slugify,
  toDateInputValue,
} from '../../lib/blogUtils';
import { useBlogSeo } from '../../lib/blogSeo';
import { BlogCoverGraphic } from './BlogCoverGraphic';
import { MarkdownRenderer } from './MarkdownRenderer';

function createEmptyDraft() {
  return {
    id: null,
    title: '',
    slug: '',
    meta_description: '',
    excerpt: '',
    content_markdown: `## Introduction\n\nExplain the deliverability problem clearly with real engineering context.\n\n> [!TIP]\n> Always validate recipient mail servers before adding addresses to production sequences.\n\n### SMTP Handshake Checklist\n\n- Verify MX records resolve cleanly\n- Detect catch-all domains before dispatch\n- Monitor 4xx vs 5xx response codes\n`,
    category: 'Deliverability',
    author_name: DEFAULT_AUTHOR_NAME,
    cover_theme: 'indigo',
    read_time_minutes: 5,
    is_featured: false,
    status: 'draft',
    published_at: toDateInputValue(new Date()),
  };
}

export function BlogAdminPage({ onOpenPost }) {
  const [authState, setAuthState] = useState('checking'); // 'checking' | 'unauthenticated' | 'authenticated' | 'unconfigured'
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [form, setForm] = useState(createEmptyDraft);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [editorMode, setEditorMode] = useState('split'); // 'split' | 'write' | 'preview'
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const textareaRef = useRef(null);

  useBlogSeo({
    title: 'Editorial CMS — GhostLead Blog',
    description: 'Protected GhostLead blog publishing workspace.',
    canonicalUrl: `${SITE_ORIGIN}/admin/blog`,
    robots: 'noindex, nofollow',
  });

  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const data = await fetchAdminBlogPosts();
      setPosts(data);
    } catch (err) {
      if (err?.status === 401) {
        setAuthState('unauthenticated');
      } else {
        setFeedback({ type: 'error', text: err?.message || 'Failed to load posts.' });
      }
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    checkAdminBlogSession()
      .then((res) => {
        if (!active) return;
        if (!res?.configured) {
          setAuthState('unconfigured');
        } else if (res?.authenticated) {
          setAuthState('authenticated');
        } else {
          setAuthState('unauthenticated');
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthState('unauthenticated');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authState !== 'authenticated') return undefined;
    let active = true;
    fetchAdminBlogPosts()
      .then((data) => {
        if (!active) return;
        setPosts(data);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401) {
          setAuthState('unauthenticated');
        } else {
          setFeedback({ type: 'error', text: err?.message || 'Failed to load posts.' });
        }
      });
    return () => {
      active = false;
    };
  }, [authState]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      await loginAdminBlog(password);
      setPassword('');
      setAuthState('authenticated');
    } catch (err) {
      setAuthError(err?.message || 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAdminBlog();
    } finally {
      setAuthState('unauthenticated');
      setPosts([]);
      setForm(createEmptyDraft());
      setSlugManuallyEdited(false);
      setFeedback(null);
    }
  };

  const handleNewArticle = () => {
    setForm(createEmptyDraft());
    setSlugManuallyEdited(false);
    setFeedback(null);
  };

  const handleSelectPost = (post) => {
    setForm({
      id: post.id,
      title: post.title || '',
      slug: post.slug || '',
      meta_description: post.meta_description || '',
      excerpt: post.excerpt || '',
      content_markdown: post.content_markdown || '',
      category: post.category || 'Deliverability',
      author_name: post.author_name || DEFAULT_AUTHOR_NAME,
      cover_theme: post.cover_theme || 'indigo',
      read_time_minutes: post.read_time_minutes || estimateReadTime(post.content_markdown || ''),
      is_featured: Boolean(post.is_featured),
      status: post.status || 'draft',
      published_at: toDateInputValue(post.published_at || post.created_at || new Date()),
    });
    setSlugManuallyEdited(true);
    setFeedback(null);
  };

  const handleTitleChange = (value) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: slugManuallyEdited ? prev.slug : slugify(value),
    }));
  };

  const handleSlugChange = (value) => {
    setSlugManuallyEdited(true);
    setForm((prev) => ({
      ...prev,
      slug: slugify(value),
    }));
  };

  const insertSnippet = (snippet) => {
    const el = textareaRef.current;
    if (!el) {
      setForm((prev) => ({
        ...prev,
        content_markdown: `${prev.content_markdown}\n${snippet}`,
      }));
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const current = form.content_markdown;
    const next = current.slice(0, start) + snippet + current.slice(end);
    setForm((prev) => ({ ...prev, content_markdown: next }));
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const handleSave = async (overrideStatus = null) => {
    setFeedback(null);
    setSaving(true);
    const targetStatus = overrideStatus || form.status;
    const payload = {
      title: form.title.trim(),
      slug: slugify(form.slug || form.title),
      meta_description: form.meta_description.trim(),
      excerpt: form.excerpt.trim(),
      content_markdown: form.content_markdown,
      category: form.category,
      author_name: form.author_name.trim() || DEFAULT_AUTHOR_NAME,
      cover_theme: form.cover_theme,
      read_time_minutes: estimateReadTime(form.content_markdown),
      is_featured: Boolean(form.is_featured),
      status: targetStatus,
      published_at: form.published_at ? new Date(`${form.published_at}T09:00:00Z`).toISOString() : null,
    };

    try {
      const saved = form.id
        ? await updateAdminBlogPost(form.id, payload)
        : await createAdminBlogPost(payload);

      if (saved) {
        setForm((prev) => ({
          ...prev,
          id: saved.id,
          slug: saved.slug,
          status: saved.status,
          read_time_minutes: saved.read_time_minutes,
          published_at: toDateInputValue(saved.published_at || saved.created_at),
        }));
        setSlugManuallyEdited(true);
      }

      await loadPosts();
      setFeedback({
        type: 'success',
        text:
          targetStatus === 'published'
            ? 'Article published and live on ghostlead.co/blog.'
            : 'Draft saved successfully.',
      });
    } catch (err) {
      if (err?.status === 401) {
        setAuthState('unauthenticated');
      } else {
        setFeedback({ type: 'error', text: err?.message || 'Could not save article.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!form.id) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteAdminBlogPost(form.id);
      await loadPosts();
      setForm(createEmptyDraft());
      setSlugManuallyEdited(false);
      setFeedback({ type: 'success', text: 'Article deleted.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to delete article.' });
    } finally {
      setDeleting(false);
    }
  };

  const metaLen = form.meta_description.length;
  const metaCounterClass =
    metaLen >= 155 && metaLen <= 160
      ? 'text-emerald-600 font-medium'
      : metaLen > 160
      ? 'text-amber-600 font-medium'
      : 'text-slate-500';

  if (authState === 'checking') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-600 flex items-center justify-center">
        <div className="text-sm font-mono text-slate-500">Verifying editorial session…</div>
      </div>
    );
  }

  if (authState === 'unconfigured') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center px-4 py-20">
        <div className="max-w-md w-full rounded-3xl border border-amber-200 bg-white p-8 space-y-4 shadow-[0_16px_45px_-16px_rgba(15,23,42,0.08)]">
          <div className="inline-flex items-center gap-2 text-amber-700 text-xs font-mono uppercase tracking-wider">
            <AlertCircle className="w-4 h-4" />
            <span>Server Configuration Required</span>
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Editorial CMS Locked</h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Set <code className="font-mono text-[#0F172A] bg-slate-100 border border-[#E2E8F0] px-1.5 py-0.5 rounded">ADMIN_BLOG_PASSWORD</code> and your server-side Supabase admin credentials in the deployment environment to enable authenticated publishing.
          </p>
        </div>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center px-4 py-20">
        <div className="max-w-md w-full rounded-3xl border border-[#E2E8F0] bg-white p-8 sm:p-10 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.12)]">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-[#2563EB] mb-6">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            GhostLead Editorial CMS
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            Protected server-side with timing-safe verification and signed HttpOnly session cookies.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-blog-password"
                className="block text-xs font-medium text-slate-700 mb-2"
              >
                Admin Password
              </label>
              <input
                id="admin-blog-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter server admin password"
                className="w-full rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#2563EB] transition-colors"
              />
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-semibold py-3 text-sm transition-colors cursor-pointer shadow-sm shadow-blue-600/20"
            >
              {authSubmitting ? 'Signing in…' : 'Sign In to Editorial CMS'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-24">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E2E8F0]">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#2563EB]">
              <FileText className="w-3.5 h-3.5" />
              <span>GhostLead Editorial Workspace • noindex</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight mt-1">
              Blog &amp; Resource CMS
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleNewArticle}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-medium bg-white hover:bg-slate-50 border border-[#E2E8F0] text-slate-700 shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Article</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave('draft')}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-medium bg-white hover:bg-slate-50 border border-[#E2E8F0] text-slate-700 shadow-2xs disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving…' : 'Save Draft'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave('published')}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white transition-colors cursor-pointer shadow-sm shadow-blue-600/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{form.status === 'published' ? 'Update Live' : 'Publish'}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium text-slate-500 hover:text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mt-5 rounded-2xl border px-4 py-3 text-sm flex items-center justify-between gap-4 shadow-2xs ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{feedback.text}</span>
            {feedback.type === 'success' && form.status === 'published' && form.slug && (
              <a
                href={`/blog/${form.slug}`}
                onClick={(e) => {
                  if (typeof onOpenPost === 'function') {
                    e.preventDefault();
                    onOpenPost(form.slug);
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900 shrink-0"
              >
                <span>View live</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Workspace Layout */}
        <div className="mt-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Sidebar: Article List */}
          <aside className="xl:col-span-3 rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden shadow-xs">
            <div className="px-4 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Articles ({posts.length})
              </span>
              {loadingPosts && (
                <span className="text-[11px] font-mono text-slate-500">Syncing…</span>
              )}
            </div>
            <div className="max-h-[680px] overflow-y-auto divide-y divide-[#E2E8F0]">
              {posts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No articles yet. Create your first post in the editor.
                </div>
              ) : (
                posts.map((post) => {
                  const selected = form.id === post.id;
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => handleSelectPost(post)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-blue-50/75 border-l-2 border-[#2563EB]'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                            post.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {post.status}
                        </span>
                        {post.is_featured && (
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                        )}
                      </div>
                      <div className="text-sm font-semibold text-[#0F172A] line-clamp-2 leading-snug">
                        {post.title}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] border ${
                            CATEGORY_STYLES[post.category] || 'border-slate-200 text-slate-600 bg-slate-50'
                          }`}
                        >
                          {post.category}
                        </span>
                        <span>{formatBlogDate(post.published_at || post.updated_at)}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Main Editor Area */}
          <div className="xl:col-span-9 space-y-6">
            {/* Metadata Card */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-5 shadow-xs">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Article Title
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="How Real-Time SMTP Handshakes Eliminate Hard Bounces"
                    className="w-full rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] px-4 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#2563EB] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Custom URL Slug
                  </label>
                  <div className="flex items-center rounded-xl bg-[#F8FAFC] focus-within:bg-white border border-[#E2E8F0] overflow-hidden focus-within:ring-2 focus-within:ring-blue-500/25 focus-within:border-[#2563EB] transition-colors">
                    <span className="px-3 text-xs font-mono text-slate-500 bg-slate-100 py-2.5 border-r border-[#E2E8F0]">
                      /blog/
                    </span>
                    <input
                      type="text"
                      value={form.slug}
                      onChange={(e) => handleSlugChange(e.target.value)}
                      placeholder="real-time-smtp-handshakes"
                      className="flex-1 bg-transparent px-3 py-2.5 text-sm font-mono text-[#1D4ED8] placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Author Name
                  </label>
                  <input
                    type="text"
                    value={form.author_name}
                    onChange={(e) => setForm((prev) => ({ ...prev, author_name: e.target.value }))}
                    placeholder={DEFAULT_AUTHOR_NAME}
                    className="w-full rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] px-4 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#2563EB] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] px-4 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#2563EB] transition-colors"
                  >
                    {BLOG_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} className="bg-white text-[#0F172A]">
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Publish Date
                    </label>
                    <input
                      type="date"
                      value={form.published_at}
                      onChange={(e) => setForm((prev) => ({ ...prev, published_at: e.target.value }))}
                      className="w-full rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] px-3 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#2563EB] transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                      className="w-full rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] px-3 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#2563EB] transition-colors"
                    >
                      <option value="draft" className="bg-white text-[#0F172A]">Draft</option>
                      <option value="published" className="bg-white text-[#0F172A]">Published</option>
                    </select>
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-700">
                      Meta Description (SEO)
                    </label>
                    <span className={`text-[11px] font-mono ${metaCounterClass}`}>
                      {metaLen} / 155–160 chars
                    </span>
                  </div>
                  <input
                    type="text"
                    value={form.meta_description}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, meta_description: e.target.value }))
                    }
                    placeholder="Concise search snippet summarizing the technical insight and takeaway..."
                    className="w-full rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] px-4 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#2563EB] transition-colors"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Excerpt
                  </label>
                  <textarea
                    rows={2}
                    value={form.excerpt}
                    onChange={(e) => setForm((prev) => ({ ...prev, excerpt: e.target.value }))}
                    placeholder="Short 1-2 sentence summary shown on article cards and at the top of the reading view."
                    className="w-full rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] px-4 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-[#2563EB] resize-none transition-colors"
                  />
                </div>
              </div>

              {/* Cover Graphic Theme Selector */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-medium text-slate-700">
                    Cover Graphic Theme
                  </span>
                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={form.is_featured}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, is_featured: e.target.checked }))
                        }
                        className="rounded border-slate-300 bg-white text-[#2563EB] focus:ring-[#2563EB]"
                      />
                      <Star className="w-3.5 h-3.5 text-amber-500" />
                      <span>Featured article</span>
                    </label>
                    <span className="text-[11px] font-mono text-slate-500">
                      Est. {estimateReadTime(form.content_markdown)} min read
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {BLOG_COVER_THEMES.map((theme) => {
                    const selected = form.cover_theme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, cover_theme: theme.id }))}
                        className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer shadow-2xs ${
                          selected
                            ? 'border-[#2563EB] ring-2 ring-blue-500/25'
                            : 'border-[#E2E8F0] hover:border-slate-300'
                        }`}
                      >
                        <BlogCoverGraphic
                          theme={theme.id}
                          category={form.category}
                          className="h-14"
                          compact
                        />
                        <div className="px-2 py-1.5 bg-white border-t border-[#E2E8F0] text-[11px] font-medium text-slate-700 truncate">
                          {theme.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Split-Pane Markdown Editor */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
                {/* Quick Markdown formatting buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: 'H2', snippet: '\n## Section Heading\n' },
                    { label: 'H3', snippet: '\n### Subheading\n' },
                    { label: 'Bold', snippet: '**bold text**' },
                    { label: 'List', snippet: '\n- First point\n- Second point\n' },
                    { label: 'Code', snippet: '\n```bash\ndig +short MX example.com\n```\n' },
                    {
                      label: 'Table',
                      snippet:
                        '\n| Record | Purpose | Example |\n| --- | --- | --- |\n| SPF | Authorize senders | `v=spf1 include:_spf.google.com ~all` |\n',
                    },
                    {
                      label: 'Callout',
                      snippet: '\n> [!NOTE]\n> Add an engineering note or tip here.\n',
                    },
                    { label: 'Link', snippet: '[RFC 5321](https://datatracker.ietf.org/doc/html/rfc5321)' },
                  ].map((tool) => (
                    <button
                      key={tool.label}
                      type="button"
                      onClick={() => insertSnippet(tool.snippet)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-white hover:bg-slate-100 text-slate-700 hover:text-[#0F172A] border border-[#E2E8F0] transition-colors cursor-pointer"
                    >
                      {tool.label}
                    </button>
                  ))}
                </div>

                {/* View Mode Switcher */}
                <div className="flex items-center rounded-lg bg-slate-200/70 p-0.5">
                  {[
                    { id: 'write', icon: Code2, label: 'Write' },
                    { id: 'split', icon: Columns2, label: 'Split' },
                    { id: 'preview', icon: Eye, label: 'Preview' },
                  ].map((mode) => {
                    const Icon = mode.icon;
                    const active = editorMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setEditorMode(mode.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-slate-600 hover:text-[#0F172A]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className={`grid ${
                  editorMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {editorMode !== 'preview' && (
                  <div className={editorMode === 'split' ? 'border-b lg:border-b-0 lg:border-r border-[#E2E8F0]' : ''}>
                    <textarea
                      ref={textareaRef}
                      value={form.content_markdown}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, content_markdown: e.target.value }))
                      }
                      spellCheck={false}
                      placeholder="Write your article in Markdown..."
                      className="w-full h-[540px] bg-white p-5 font-mono text-[13px] leading-relaxed text-[#0F172A] placeholder:text-slate-400 focus:outline-none resize-y"
                    />
                  </div>
                )}

                {editorMode !== 'write' && (
                  <div className="h-[540px] overflow-y-auto p-6 bg-white">
                    <div className="max-w-[740px] mx-auto">
                      <MarkdownRenderer content={form.content_markdown} />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            {form.id && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-mono text-slate-500">
                  ID: {form.id}
                </span>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deleting ? 'Deleting…' : 'Delete Article'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default BlogAdminPage;
