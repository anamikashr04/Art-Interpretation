import type { Region } from '../types';

/**
 * Deterministic, rule-based "Explore next" suggestion. Not generative.
 *
 * Rules, in order:
 * 1. Nothing explored yet: suggest the first region in the default order.
 * 2. Otherwise: the first unexplored region in the current region's
 *    `related` list (if the content team supplied one).
 * 3. Otherwise: the first unexplored region in the default order.
 * 4. Everything explored: return null (completion state).
 * The currently selected region is never suggested.
 */
export function recommend(
  regions: Region[],
  defaultOrder: string[],
  currentId: string | null,
  explored: ReadonlySet<string>,
): Region | null {
  const byId = new Map(regions.map((r) => [r.id, r]));
  const order = [...defaultOrder.filter((id) => byId.has(id)), ...regions.map((r) => r.id).filter((id) => !defaultOrder.includes(id))];
  const ok = (id: string) => byId.has(id) && id !== currentId && !explored.has(id);

  if (explored.size === 0 && !currentId) return byId.get(order[0]) ?? null;

  const current = currentId ? byId.get(currentId) : undefined;
  for (const id of current?.related ?? []) if (ok(id)) return byId.get(id)!;
  for (const id of order) if (ok(id)) return byId.get(id)!;
  return null;
}

/** Broad themes of the 26 details, used to follow what the visitor lingers on. */
export const THEMES: Record<string, 'figure' | 'textile' | 'swan' | 'architecture' | 'nature' | 'maker'> = {
  face: 'figure', 'hair-flower': 'figure', jewellery: 'figure', gesture: 'figure', 'resting-hands': 'figure', feet: 'figure',
  blouse: 'textile', 'sleeve-border': 'textile', pallu: 'textile', sari: 'textile', 'zari-border': 'textile', pleats: 'textile',
  hamsa: 'swan', 'hamsa-head': 'swan', 'lotus-leaf': 'swan', 'hanging-leaf': 'swan',
  column: 'architecture', 'column-base': 'architecture', 'carved-ledge': 'architecture', 'red-wall': 'architecture', pedestal: 'architecture', quatrefoil: 'architecture', steps: 'architecture',
  pond: 'nature', garden: 'nature',
  signature: 'maker',
};
export type Theme = (typeof THEMES)[string];

export interface SmartSuggestion {
  region: Region;
  /** Why it was suggested, for the label shown to the visitor. */
  reason: 'start' | 'related' | 'theme' | 'small' | 'order';
  theme?: Theme;
}

/**
 * Smarter rule-based suggestion (still not generative, and fully explainable).
 * Each unexplored detail is scored from what the visitor has actually done:
 * - related to the detail open now (designer-curated links): up to 3 points;
 * - in the theme the visitor has spent most time on (share of seconds x 3);
 * - a small, high-priority detail, if the visitor tends to open small details (1.5);
 * - its place in the narrative order (small tie-breaker).
 * The strongest contribution becomes the reason shown to the visitor.
 * `seconds` is time spent per explored detail, from the visit history.
 */
export function recommendSmart(
  regions: Region[],
  defaultOrder: string[],
  currentId: string | null,
  seconds: ReadonlyMap<string, number>,
): SmartSuggestion | null {
  const byId = new Map(regions.map((r) => [r.id, r]));
  const order = [...defaultOrder.filter((id) => byId.has(id)), ...regions.map((r) => r.id).filter((id) => !defaultOrder.includes(id))];
  if (seconds.size === 0 && !currentId) return byId.has(order[0]) ? { region: byId.get(order[0])!, reason: 'start' } : null;

  const total = [...seconds.values()].reduce((a, b) => a + b, 0) || 1;
  const themeSec = new Map<Theme, number>();
  for (const [id, s] of seconds) { const th = THEMES[id]; if (th) themeSec.set(th, (themeSec.get(th) ?? 0) + s); }
  const small = (id: string) => (byId.get(id)?.priority ?? 0) >= 7;
  const smallSeen = [...seconds.keys()].filter(small);
  const smallLover = smallSeen.length >= 2 && smallSeen.reduce((a, id) => a + (seconds.get(id) ?? 0), 0) / total >= 0.4;
  const related = byId.get(currentId ?? '')?.related ?? [];

  let best: SmartSuggestion | null = null, bestScore = -Infinity;
  order.forEach((id, i) => {
    if (id === currentId || seconds.has(id)) return;
    const rIdx = related.indexOf(id);
    const parts = {
      related: rIdx >= 0 ? 3 - rIdx * 0.5 : 0,
      // Theme interest counts more once several details have been seen.
      theme: THEMES[id] ? ((themeSec.get(THEMES[id]) ?? 0) / total) * 3 * Math.min(1, (seconds.size - 1) / 3) : 0,
      small: smallLover && small(id) ? 1.5 : 0,
      order: (order.length - i) / order.length,
    };
    const score = parts.related + parts.theme + parts.small + parts.order * 0.5;
    if (score > bestScore) {
      bestScore = score;
      const top = (['related', 'theme', 'small'] as const).reduce((a, k) => (parts[k] > parts[a] ? k : a), 'related' as 'related' | 'theme' | 'small');
      const reason = parts[top] > 0 ? top : 'order';
      best = { region: byId.get(id)!, reason, theme: reason === 'theme' ? THEMES[id] : undefined };
    }
  });
  return best;
}
