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
