/**
 * Prepend Astro `base` to a root-relative path.
 * Works both at build time (Astro pages) and at client runtime (React / Vite).
 *
 * @example withBase("/archive")      => "/blog/archive"
 * @example withBase("/")             => "/blog/"
 * @example withBase("/articles/foo") => "/blog/articles/foo"
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  if (!base) return path;
  return path === "/" ? `${base}/` : `${base}${path}`;
}

/**
 * Strip the Astro `base` prefix from a pathname for matching against
 * content-defined routes (e.g. site.json nav hrefs).
 */
export function stripBase(pathname: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  if (!base) return pathname;
  return pathname.startsWith(base) ? pathname.slice(base.length) || "/" : pathname;
}
