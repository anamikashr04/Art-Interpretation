import { NEEDS_INPUT_MARKER } from '../data/regions';
import { UI, localizeRegion } from '../i18n';
import type { Lang, Region } from '../types';

/**
 * The ordered text blocks shown in the interpretation panel.
 * Both the panel and the narration (browser voice and the recording
 * script) are built from this one function, so narration always matches
 * the text displayed on screen, in the selected language.
 * Empty layers produce no blocks (not shown, not read).
 */
export type PanelBlock =
  | { kind: 'title'; text: string }
  | { kind: 'section'; layer: 'observation' | 'interpretation' | 'context'; text: string }
  | { kind: 'note'; text: string }
  | { kind: 'para'; layer: 'observation' | 'interpretation' | 'context'; text: string }
  | { kind: 'source'; text: string };

export const SECTION_LABELS = UI.en.sections;
export const INTERPRETATION_NOTE = UI.en.interpretationNote;

function hasNoContent(region: Region): boolean {
  const c = region.content;
  const all = [...c.observation, ...c.interpretation, ...c.context.map((x) => x.text)];
  return all.length === 0 || all.every((t) => t.includes(NEEDS_INPUT_MARKER));
}

export function panelBlocks(region: Region, lang: Lang = 'en'): PanelBlock[] {
  const r = localizeRegion(region, lang);
  const t = UI[lang];
  const c = r.content;
  const out: PanelBlock[] = [{ kind: 'title', text: r.title }];
  if (hasNoContent(r)) {
    out.push({ kind: 'note', text: `${NEEDS_INPUT_MARKER} ${t.noContent}` });
    return out;
  }
  if (c.observation.length) {
    out.push({ kind: 'section', layer: 'observation', text: t.sections.observation });
    c.observation.forEach((x) => out.push({ kind: 'para', layer: 'observation', text: x }));
  }
  if (c.interpretation.length) {
    out.push({ kind: 'section', layer: 'interpretation', text: t.sections.interpretation });
    out.push({ kind: 'note', text: t.interpretationNote });
    c.interpretation.forEach((x) => out.push({ kind: 'para', layer: 'interpretation', text: x }));
  }
  if (c.context.length) {
    out.push({ kind: 'section', layer: 'context', text: t.sections.context });
    c.context.forEach((item) => {
      out.push({ kind: 'para', layer: 'context', text: item.text });
      out.push({ kind: 'source', text: `${t.source}: ${item.source}` });
    });
  }
  return out;
}

/** Narration text: every visible block, in order. Labels get a full stop so speech pauses. */
export function narrationText(region: Region, lang: Lang = 'en'): string[] {
  const stop = lang === 'hi' ? '।' : '.';
  return panelBlocks(region, lang).map((b) => (b.kind === 'title' || b.kind === 'section' ? `${b.text}${stop}` : b.text));
}
