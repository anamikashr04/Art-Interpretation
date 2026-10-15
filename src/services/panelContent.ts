import { NEEDS_INPUT_MARKER } from '../data/regions';
import type { Region } from '../types';

/**
 * The ordered text blocks shown in the interpretation panel.
 * Both the panel and the narration are built from this one function,
 * so narration always reads exactly the text displayed on screen.
 * Empty layers produce no blocks (not shown, not read).
 */
export type PanelBlock =
  | { kind: 'title'; text: string }
  | { kind: 'section'; layer: 'observation' | 'interpretation' | 'context'; text: string }
  | { kind: 'note'; text: string }
  | { kind: 'para'; layer: 'observation' | 'interpretation' | 'context'; text: string }
  | { kind: 'source'; text: string };

export const SECTION_LABELS = {
  observation: 'What you can see',
  interpretation: 'One possible reading',
  context: 'Context',
} as const;

export const INTERPRETATION_NOTE = 'This is an interpretation. You may see it differently.';

/** Shown (and read) instead of empty sections when a detail has no approved text yet. */
export const NO_CONTENT_NOTE = `${NEEDS_INPUT_MARKER} Text for this detail has not been added yet.`;

function hasNoContent(region: Region): boolean {
  const c = region.content;
  const all = [...c.observation, ...c.interpretation, ...c.context.map((x) => x.text)];
  return all.length === 0 || all.every((t) => t.includes(NEEDS_INPUT_MARKER));
}

export function panelBlocks(region: Region): PanelBlock[] {
  const c = region.content;
  const out: PanelBlock[] = [{ kind: 'title', text: region.title }];
  if (hasNoContent(region)) {
    out.push({ kind: 'note', text: NO_CONTENT_NOTE });
    return out;
  }
  if (c.observation.length) {
    out.push({ kind: 'section', layer: 'observation', text: SECTION_LABELS.observation });
    c.observation.forEach((t) => out.push({ kind: 'para', layer: 'observation', text: t }));
  }
  if (c.interpretation.length) {
    out.push({ kind: 'section', layer: 'interpretation', text: SECTION_LABELS.interpretation });
    out.push({ kind: 'note', text: INTERPRETATION_NOTE });
    c.interpretation.forEach((t) => out.push({ kind: 'para', layer: 'interpretation', text: t }));
  }
  if (c.context.length) {
    out.push({ kind: 'section', layer: 'context', text: SECTION_LABELS.context });
    c.context.forEach((item) => {
      out.push({ kind: 'para', layer: 'context', text: item.text });
      out.push({ kind: 'source', text: `Source: ${item.source}` });
    });
  }
  return out;
}

/** Narration text: every visible block, in order. Labels get a full stop so speech pauses. */
export function narrationText(region: Region): string[] {
  return panelBlocks(region).map((b) => (b.kind === 'title' || b.kind === 'section' ? `${b.text}.` : b.text));
}
