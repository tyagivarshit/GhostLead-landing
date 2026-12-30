import { useEffect } from 'react';

function upsertMetaTag(attrName, attrValue, content) {
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  const created = !el;
  const previousContent = el ? el.getAttribute('content') : null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
  return () => {
    if (created) {
      el.remove();
    } else if (previousContent === null) {
      el.removeAttribute('content');
    } else {
      el.setAttribute('content', previousContent);
    }
  };
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  const created = !el;
  const previousHref = el ? el.getAttribute('href') : null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
  return () => {
    if (created) {
      el.remove();
    } else if (previousHref === null) {
      el.removeAttribute('href');
    } else {
      el.setAttribute('href', previousHref);
    }
  };
}

function upsertJsonLd(id, data) {
  const existing = document.getElementById(id);
  if (existing) existing.remove();
  if (!data) return () => {};

  const script = document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
  document.head.appendChild(script);
  return () => {
    script.remove();
  };
}

/**
 * Dynamically synchronizes document <title>, meta description, robots, canonical URL,
 * OpenGraph, Twitter Cards, and Article JSON-LD for GhostLead blog & admin views.
 */
export function useBlogSeo({
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  robots = 'index, follow',
  jsonLd = null,
}) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const cleanups = [];
    const prevTitle = document.title;

    if (title) {
      document.title = title;
      cleanups.push(() => {
        document.title = prevTitle;
      });
    }

    if (description !== undefined) {
      cleanups.push(upsertMetaTag('name', 'description', description));
      cleanups.push(upsertMetaTag('property', 'og:description', description));
      cleanups.push(upsertMetaTag('name', 'twitter:description', description));
    }

    if (title) {
      cleanups.push(upsertMetaTag('name', 'title', title));
      cleanups.push(upsertMetaTag('property', 'og:title', title));
      cleanups.push(upsertMetaTag('name', 'twitter:title', title));
    }

    if (ogType) {
      cleanups.push(upsertMetaTag('property', 'og:type', ogType));
    }

    if (robots) {
      cleanups.push(upsertMetaTag('name', 'robots', robots));
    }

    if (canonicalUrl) {
      cleanups.push(upsertCanonical(canonicalUrl));
      cleanups.push(upsertMetaTag('property', 'og:url', canonicalUrl));
    }

    cleanups.push(upsertMetaTag('name', 'twitter:card', 'summary_large_image'));

    if (jsonLdString) {
      cleanups.push(upsertJsonLd('ghostlead-blog-jsonld', JSON.parse(jsonLdString)));
    }

    return () => {
      for (let i = cleanups.length - 1; i >= 0; i -= 1) {
        cleanups[i]();
      }
    };
  }, [title, description, canonicalUrl, ogType, robots, jsonLdString]);
}
