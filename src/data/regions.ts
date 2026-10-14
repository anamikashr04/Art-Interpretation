import type { Polygon, Region, RegionContent } from '../types';
import { ARTWORK } from './artwork';

/*
 * SINGLE SOURCE OF TRUTH for every interpretation region.
 *
 * Each region holds its id, title, geometry, content (observation,
 * interpretation, verified context with sources) and related-region
 * suggestions. Narration is built from the same blocks the panel shows
 * (services/panelContent.ts), so it reads exactly the visible text.
 *
 * ---------------------------------------------------------------
 * CONTENT STATUS: [NEEDS INPUT]
 * The LOOK CLOSER presentation was not available when this file was
 * written. The region list below is the candidate list from the build
 * specification, traced on the supplied image. No interpretation text
 * has been written, to avoid inventing artwork facts.
 * Replace every NEEDS_INPUT entry with approved content. Keep the layers
 * separate: `observation` = what is visible, `interpretation` = a reading,
 * `context` = verified facts, each with its source. Delete a layer's entries
 * (empty array) to hide that layer.
 * ---------------------------------------------------------------
 *
 * Geometry: polygons are traced in pixels on the supplied 690 x 1200
 * image and converted to 0..1 artwork-relative coordinates by `px()`.
 * Turn on "Show region outlines" in researcher mode to check alignment.
 */

export const NEEDS_INPUT_MARKER = '[NEEDS INPUT]';

/** Placeholder content for a region until approved text is supplied. */
const NEEDS_INPUT = (what: string): RegionContent => ({
  observation: [`${NEEDS_INPUT_MARKER} Observation for ${what}.`],
  interpretation: [`${NEEDS_INPUT_MARKER} Interpretation for ${what}.`],
  context: [{ text: `${NEEDS_INPUT_MARKER} Verified context for ${what}.`, source: NEEDS_INPUT_MARKER }],
});

/** Convert a polygon traced in source-image pixels to artwork-relative coordinates. */
function px(points: Array<[number, number]>): Polygon {
  return points.map(([x, y]) => ({ x: x / ARTWORK.naturalWidth, y: y / ARTWORK.naturalHeight }));
}

export const REGIONS: Region[] = [
  {
    id: 'face',
    title: "Damayanti's face",
    priority: 6,
    shapes: [
      px([
        [245, 222],
        [300, 212],
        [372, 225],
        [380, 300],
        [350, 338],
        [290, 342],
        [250, 300],
      ]),
    ],
    content: NEEDS_INPUT("Damayanti's face and gaze"),
    related: [],
  },
  {
    id: 'gesture',
    title: 'Her hand and gesture',
    priority: 6,
    shapes: [
      // Hand raised to the cheek, with the bangles at the wrist.
      px([
        [322, 318],
        [372, 318],
        [378, 400],
        [326, 400],
      ]),
      // Hands resting on the ledge.
      px([
        [328, 440],
        [408, 440],
        [408, 508],
        [328, 508],
      ]),
    ],
    content: NEEDS_INPUT('the hand and gesture'),
    related: [],
  },
  {
    id: 'jewellery',
    title: 'Jewellery',
    priority: 7,
    shapes: [
      // Pearl necklace.
      px([
        [252, 292],
        [300, 292],
        [306, 368],
        [258, 368],
      ]),
      // Anklet.
      px([
        [158, 972],
        [238, 972],
        [238, 1016],
        [158, 1016],
      ]),
    ],
    content: NEEDS_INPUT('the jewellery'),
    related: [],
  },
  {
    id: 'sari',
    title: 'The sari',
    priority: 3,
    shapes: [
      px([
        [198, 335],
        [255, 330],
        [322, 352],
        [334, 440],
        [346, 515],
        [335, 700],
        [330, 820],
        [300, 905],
        [262, 975],
        [150, 1048],
        [66, 1042],
        [108, 900],
        [124, 720],
        [118, 560],
        [150, 470],
        [192, 400],
      ]),
    ],
    content: NEEDS_INPUT('the sari and its detailing'),
    related: [],
  },
  {
    id: 'hamsa',
    title: 'The Hamsa',
    priority: 6,
    shapes: [
      px([
        [478, 280],
        [560, 280],
        [565, 312],
        [665, 300],
        [668, 450],
        [612, 502],
        [520, 502],
        [462, 462],
        [462, 382],
        [500, 360],
        [505, 322],
        [478, 322],
      ]),
    ],
    content: NEEDS_INPUT('the Hamsa'),
    related: [],
  },
  {
    id: 'architecture',
    title: 'Column and pedestal',
    priority: 2,
    shapes: [
      // Column on the left.
      px([
        [22, 0],
        [245, 0],
        [245, 240],
        [238, 472],
        [18, 472],
      ]),
      // Carved pedestal on the right.
      px([
        [418, 488],
        [690, 488],
        [690, 1040],
        [412, 1040],
      ]),
    ],
    content: NEEDS_INPUT('the column, pedestal and carved details'),
    related: [],
  },
  {
    id: 'garden',
    title: 'Garden and pond',
    priority: 1,
    shapes: [
      // Trees behind the figure.
      px([
        [246, 0],
        [690, 0],
        [690, 300],
        [246, 300],
      ]),
      // Pond with lotus buds, lower right.
      px([
        [412, 1040],
        [690, 1040],
        [690, 1200],
        [412, 1200],
      ]),
    ],
    content: NEEDS_INPUT('the garden, water and overall composition'),
    related: [],
  },
];

/**
 * Default exploration order used by "Explore next" when a region has no
 * `related` list. This is a reading order (figure first, then setting),
 * not a claim about meaning. Edit freely.
 */
export const DEFAULT_ORDER: string[] = ['face', 'gesture', 'hamsa', 'sari', 'jewellery', 'architecture', 'garden'];

export const REGION_BY_ID: Record<string, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export function isPlaceholder(region: Region): boolean {
  const c = region.content;
  return [...c.observation, ...c.interpretation, ...c.context.flatMap((x) => [x.text, x.source])].some((t) => t.includes(NEEDS_INPUT_MARKER));
}
