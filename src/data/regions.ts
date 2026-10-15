import type { Polygon, Region } from '../types';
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
 * CONTENT STATUS (15 Oct 2026): DRAFT, written by Claude at the
 * researcher's request, awaiting her review (reviewStatus: 'draft').
 *  - observation: describes only what is visible in the supplied image.
 *  - interpretation: possible readings, shown as interpretation.
 *  - context: only statements found in the cited sources. Regions with
 *    no verified context have an empty list (section hidden).
 * Set reviewStatus to 'approved' after checking each region.
 *
 * Earlier status note:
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
    content: {
      observation: [
        'Damayanti tilts her head and rests her cheek against her fingers. Her eyes are turned towards the swan on the pedestal.',
        'Her dark hair is drawn back, with a pink flower tucked into it.',
      ],
      interpretation: [
        'Her resting head and lowered eyes can be read as quiet listening, or as someone lost in thought about what she is hearing.',
      ],
      context: [
        {
          text: 'Ravi Varma painted Damayanti more than once, following her life from a young girl to a married woman.',
          source: 'Google Arts & Culture, “Damayanti And Hamsam”, Raja Ravi Varma, 1899 (description by the Sandeep & Gitanjali Maini Foundation)',
        },
      ],
    },
    reviewStatus: 'draft',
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
    content: {
      observation: [
        'One hand is raised to her cheek. Her other arm rests along the stone ledge, with her hands close to the edge where the swan stands.',
      ],
      interpretation: [
        'The hand at the cheek is often read as a pose of thought or longing. Leaning on the ledge also brings her closer to the swan, as if she is listening carefully.',
      ],
      context: [],
    },
    reviewStatus: 'draft',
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
    content: {
      observation: [
        'A long string of pearls hangs from her neck. She wears earrings, bangles on both wrists, and an anklet on her bare foot.',
      ],
      interpretation: [
        'The jewellery is fine but not heavy. It may hint at her royal status without drawing attention away from her face and the swan.',
      ],
      context: [],
    },
    reviewStatus: 'draft',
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
    content: {
      observation: [
        'She wears a deep red sari with a gold border over a pink blouse. The border crosses her body diagonally and the cloth falls in folds to her feet.',
      ],
      interpretation: [
        'The strong red makes her the first thing many viewers notice. Some read the colour as a sign of emotion or longing.',
      ],
      context: [],
    },
    reviewStatus: 'draft',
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
    content: {
      observation: [
        'A white swan stands on a large green leaf on top of the pedestal. Its neck curves and its head turns towards Damayanti, with its wings slightly raised.',
      ],
      interpretation: [
        'The swan bends towards her as if it is in the middle of speaking. You can read the painting as the moment the message is delivered.',
      ],
      context: [
        {
          text: 'In the Mahabharata, King Nala catches a swan with golden wings. It promises to speak of him to Damayanti, flies to her city, and tells her about Nala in human speech.',
          source: 'Mahabharata, Vana Parva, Section LIII, translated by K. M. Ganguli',
        },
      ],
    },
    reviewStatus: 'draft',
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
    content: {
      observation: [
        'A tall fluted column with a base carved in petal shapes rises behind her. On the right, an octagonal pedestal with carved panels holds up the swan. She stands on pale stone steps.',
      ],
      interpretation: [
        'The heavy stone forms frame the two figures on either side, so the open space between Damayanti and the swan becomes the centre of the picture.',
      ],
      context: [],
    },
    reviewStatus: 'draft',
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
    content: {
      observation: [
        'Behind the terrace, trees in reds and browns fill the background. In the lower right, pink lotus buds rise from a pond, and a lotus leaf lies on the step at the bottom left.',
      ],
      interpretation: [
        'The quiet garden gives the scene a private, calm mood, as if this conversation is happening away from the rest of the palace.',
      ],
      context: [],
    },
    reviewStatus: 'draft',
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
