// src/utils/paths.ts
// Idempotent base-path helper so every internal link and CMS-uploaded asset
// works seamlessly both on the GitHub Pages project subpath preview
// (/CMA_Handball_SiteWeb/) and on the production custom domain (/).

const RAW_BASE = import.meta.env.BASE_URL || '/';
const CLEAN_BASE = RAW_BASE === '/' ? '' : RAW_BASE.replace(/\/+$/, '');

export function withBase(path?: string | null): string {
  if (!path) return CLEAN_BASE || '/';
  const trimmed = path.trim();
  if (!trimmed) return CLEAN_BASE || '/';
  // Leave external URLs, anchors, mailto, tel, and data URIs untouched
  if (/^(https?:|mailto:|tel:|data:|#)/i.test(trimmed)) {
    return trimmed;
  }
  if (!CLEAN_BASE) {
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  if (trimmed === CLEAN_BASE || trimmed.startsWith(`${CLEAN_BASE}/`)) {
    return trimmed;
  }
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${CLEAN_BASE}${normalized}`;
}

export function stripBase(pathname: string): string {
  if (!CLEAN_BASE) return pathname || '/';
  if (pathname === CLEAN_BASE) return '/';
  if (pathname.startsWith(`${CLEAN_BASE}/`)) {
    return pathname.slice(CLEAN_BASE.length) || '/';
  }
  return pathname || '/';
}
