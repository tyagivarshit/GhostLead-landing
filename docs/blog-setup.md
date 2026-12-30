# GhostLead Editorial Blog — Setup Guide

## 1. Database Migration (Supabase / PostgreSQL)
Run [`docs/sql/blog_posts.sql`](sql/blog_posts.sql) in the Supabase SQL Editor (or your migration runner).

This creates:
- `public.blog_posts` with strict constraints, unique `slug`, auto-updating `updated_at` trigger, and indexes.
- Row Level Security (RLS) allowing anonymous read-only access **only** to rows where `status = 'published'` and `published_at <= now()`.
- Zero anonymous write policies. All admin CRUD runs through `/api/admin/blog/*` using server-side credentials.

## 2. Deployment Environment Variables (Vercel Server-Side Only)
Configure these environment variables in your Vercel project settings for `ghostlead.co` (do **not** prefix with `VITE_`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Yes (or falls back to `VITE_SUPABASE_URL`) | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (for admin writes & draft reads) | Server-side Supabase admin key used exclusively inside `api/_lib/supabaseAdmin.js` |
| `ADMIN_BLOG_PASSWORD` | Yes | Admin password verified with SHA-256 + `crypto.timingSafeEqual` |
| `ADMIN_BLOG_SESSION_SECRET` | Recommended | 32+ char random HMAC signing key for `HttpOnly` session cookies (derived from `ADMIN_BLOG_PASSWORD` if omitted) |

## 3. Routes
- Public Blog Index: `https://ghostlead.co/blog`
- Public Article View: `https://ghostlead.co/blog/[slug]`
- Protected Admin CMS: `https://ghostlead.co/admin/blog` (`noindex, nofollow`, excluded from `/sitemap.xml` and disallowed in `public/robots.txt`)
- Dynamic Sitemap: `https://ghostlead.co/sitemap.xml` (auto-lists published articles, excludes drafts and `/admin/blog`)
- Public API: `GET /api/blog` (`api/blog/index.js`), `GET /api/blog/:slug` (rewritten via `vercel.json` to `api/blog-post.js?slug=:slug`)
- Admin API (requires signed `HttpOnly` cookie, returns `401` otherwise):
  - `GET /api/admin/blog/login` (session check)
  - `POST /api/admin/blog/login` (sign in)
  - `DELETE /api/admin/blog/login` (sign out)
  - `GET /api/admin/blog/posts` (list all incl. drafts)
  - `POST /api/admin/blog/posts` (create post)
  - `GET / PATCH / PUT / DELETE /api/admin/blog/posts/:id` (rewritten via `vercel.json` to `api/admin/blog/post.js?id=:id`)
