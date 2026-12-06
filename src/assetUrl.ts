/**
 * Resolves a file in /public against the app's base path, so the app works
 * both at a domain root (Vercel, localhost) and in a sub-folder
 * (GitHub Pages: https://<user>.github.io/<repo>/).
 */
export function assetUrl(path: string): string {
  const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) ?? '/';
  const rel = `${base.endsWith('/') ? base : base + '/'}${path.replace(/^\//, '')}`;
  return typeof document !== 'undefined' ? new URL(rel, document.baseURI).href : rel;
}
