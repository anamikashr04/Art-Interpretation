import type { ExplorationEntry } from '../types';

/**
 * Playful visitor archetypes from the project's research (Treasure Hunter, Story
 * Chaser, Memory Maker, Detail Detective, Slow Wanderer). The archetype is worked
 * out on this device from what the visitor opened, only to make a keepsake card.
 * It is not a profile: nothing is stored, sent or used to change the experience.
 */
export interface Archetype {
  id: 'treasure' | 'story' | 'memory' | 'detail' | 'wanderer';
  name: string;
  tagline: string;
  because: string;
}

export interface VisitStats {
  details: { regionId: string; seconds: number; source: ExplorationEntry['source'] }[];
  discovered: number;
  totalSeconds: number;
  byGaze: number;
}

/** Time with each detail = time until the next detail was opened (or the visit ended). */
export function visitStats(history: ExplorationEntry[], endedAtMs: number): VisitStats {
  const per = new Map<string, { seconds: number; source: ExplorationEntry['source'] }>();
  history.forEach((h, i) => {
    const next = i + 1 < history.length ? history[i + 1].at : endedAtMs;
    const s = Math.max(0, (next - h.at) / 1000);
    const cur = per.get(h.regionId);
    per.set(h.regionId, { seconds: (cur?.seconds ?? 0) + s, source: cur?.source ?? h.source });
  });
  const details = [...per.entries()].map(([regionId, v]) => ({ regionId, ...v }));
  return {
    details,
    discovered: details.length,
    totalSeconds: details.reduce((a, d) => a + d.seconds, 0),
    byGaze: details.filter((d) => d.source === 'gaze').length,
  };
}

const SMALL = ['face', 'gesture', 'jewellery', 'hair-flower', 'hamsa-head', 'feet', 'resting-hands', 'sleeve-border', 'signature'];

export function pickArchetype(st: VisitStats, total: number): Archetype {
  const ids = new Set(st.details.map((d) => d.regionId));
  const small = SMALL.filter((s) => ids.has(s)).length;
  const avg = st.discovered ? st.totalSeconds / st.discovered : 0;
  if (st.discovered >= Math.ceil(total * 0.6))
    return { id: 'treasure', name: 'Treasure Hunter', tagline: 'You go looking for hidden gems and unexpected finds.', because: `You found ${st.discovered} of ${total} details in the painting.` };
  if (small >= 3)
    return { id: 'detail', name: 'Detail Detective', tagline: 'You examine art closely and notice what others miss.', because: `You found ${small} of the smallest details in the painting.` };
  if (ids.has('hamsa') && ids.has('face'))
    return { id: 'story', name: 'Story Chaser', tagline: 'You look for the stories and meanings behind a work.', because: 'You followed both Damayanti and the Hamsa, the two figures at the heart of the story.' };
  if (avg >= 20)
    return { id: 'wanderer', name: 'Slow Wanderer', tagline: 'You take your time and let a painting speak.', because: `You spent about ${Math.round(avg)} seconds with each detail you opened.` };
  return { id: 'memory', name: 'Memory Maker', tagline: 'You collect moments worth sharing with others.', because: 'You picked out the moments that stay with you. Take this one with you.' };
}
