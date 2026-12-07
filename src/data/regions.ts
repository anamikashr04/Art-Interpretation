import type { Polygon, Region } from '../types';
import { ARTWORK } from './artwork';

const GAC = "Google Arts & Culture, “Damayanti And Hamsam”, Raja Ravi Varma, 1899 (description by the Sandeep & Gitanjali Maini Foundation)";
const MB = "Mahabharata, Vana Parva, Section LIII, translated by K. M. Ganguli";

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
 * 26 regions (Dec 2026): finer details added across figure, swan, architecture and garden.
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
    id: "face",
    title: "Damayanti's face",
    priority: 7,
    shapes: [
      px([[285, 232], [330, 224], [372, 236], [376, 296], [352, 334], [304, 338], [284, 300]]),
    ],
    content: { observation: ["Damayanti tilts her head and rests her cheek against her fingers. Her eyes are turned towards the swan on the pedestal."], interpretation: ["Her resting head and lowered eyes can be read as quiet listening, or as someone lost in thought about what she is hearing."], context: [{ text: "Ravi Varma painted Damayanti more than once, following her life from a young girl to a married woman.", source: GAC }] },
    reviewStatus: 'draft',
    related: ['hamsa-head', 'hair-flower', 'gesture'],
  },
  {
    id: "hair-flower",
    title: "Hair and flower",
    priority: 8,
    shapes: [
      px([[238, 226], [290, 214], [300, 232], [286, 268], [282, 300], [246, 300], [236, 262]]),
    ],
    content: { observation: ["Her dark hair is drawn back into a knot at the back of her head, with a pink flower tucked into it."], interpretation: ["The single flower is a small, fresh touch that softens the formal pose."], context: [] },
    reviewStatus: 'draft',
    related: ['face', 'jewellery', 'blouse'],
  },
  {
    id: "jewellery",
    title: "Jewellery",
    priority: 9,
    shapes: [
      px([[258, 292], [300, 292], [304, 366], [276, 366], [262, 330]]),
      px([[288, 276], [306, 276], [306, 306], [288, 306]]),
    ],
    content: { observation: ["A long string of pearls hangs from her neck, and small gold earrings catch the light."], interpretation: ["The jewellery is fine but not heavy. It may hint at her royal status without drawing attention away from her face and the swan."], context: [] },
    reviewStatus: 'draft',
    related: ['face', 'gesture', 'feet'],
  },
  {
    id: "gesture",
    title: "Her hand and gesture",
    priority: 8,
    shapes: [
      px([[322, 316], [376, 316], [376, 398], [322, 398]]),
    ],
    content: { observation: ["One hand is raised to her cheek, with purple and gold bangles at the wrist."], interpretation: ["The hand at the cheek is often read as a pose of thought or longing."], context: [] },
    reviewStatus: 'draft',
    related: ['face', 'resting-hands', 'jewellery'],
  },
  {
    id: "resting-hands",
    title: "Hands on the ledge",
    priority: 8,
    shapes: [
      px([[326, 446], [404, 446], [404, 508], [326, 508]]),
    ],
    content: { observation: ["Her other arm lies along the stone ledge. Her hands rest near its edge, with bangles at the wrist, close to where the swan stands."], interpretation: ["Resting her weight here brings her nearer to the swan, as if she has leaned in to hear it better."], context: [] },
    reviewStatus: 'draft',
    related: ['gesture', 'carved-ledge', 'hamsa'],
  },
  {
    id: "blouse",
    title: "Pink blouse",
    priority: 5,
    shapes: [
      px([[194, 318], [262, 300], [288, 330], [282, 384], [196, 386]]),
    ],
    content: { observation: ["A short-sleeved pink blouse covers her shoulder and upper arm."], interpretation: ["The soft pink sits between the red of the sari and the colour of her skin, easing the strong contrast."], context: [] },
    reviewStatus: 'draft',
    related: ['sleeve-border', 'sari', 'pallu'],
  },
  {
    id: "sleeve-border",
    title: "Gold sleeve band",
    priority: 7,
    shapes: [
      px([[188, 382], [284, 382], [284, 420], [188, 420]]),
    ],
    content: { observation: ["A wide gold band edges the sleeve of the blouse on her upper arm."], interpretation: ["The gold band repeats the gold of the sari border, tying her clothing together."], context: [] },
    reviewStatus: 'draft',
    related: ['zari-border', 'blouse', 'jewellery'],
  },
  {
    id: "pallu",
    title: "The pallu",
    priority: 5,
    shapes: [
      px([[286, 336], [330, 330], [352, 420], [352, 600], [318, 600], [300, 460]]),
    ],
    content: { observation: ["The end of the sari is drawn over her shoulder and falls down the front of her body, edged with a gold border."], interpretation: ["The falling line of the pallu leads the eye down from her face towards her hands and the ledge."], context: [] },
    reviewStatus: 'draft',
    related: ['sari', 'zari-border', 'face'],
  },
  {
    id: "sari",
    title: "The sari",
    priority: 3,
    shapes: [
      px([[122, 420], [300, 420], [336, 620], [330, 840], [120, 840], [110, 600]]),
    ],
    content: { observation: ["She wears a deep red sari with a gold border over a pink blouse. The cloth falls in folds to her feet."], interpretation: ["The strong red makes her the first thing many viewers notice. Some read the colour as a sign of emotion or longing."], context: [] },
    reviewStatus: 'draft',
    related: ['zari-border', 'pleats', 'pallu'],
  },
  {
    id: "zari-border",
    title: "Gold border of the sari",
    priority: 6,
    shapes: [
      px([[306, 604], [346, 614], [338, 694], [224, 802], [140, 846], [128, 816], [212, 772], [310, 680]]),
    ],
    content: { observation: ["A gold border runs diagonally across the sari, from her waist down to her knees."], interpretation: ["The diagonal border adds movement to a still figure and draws a line through the painting towards the steps."], context: [] },
    reviewStatus: 'draft',
    related: ['sleeve-border', 'sari', 'pleats'],
  },
  {
    id: "pleats",
    title: "Folds at the hem",
    priority: 4,
    shapes: [
      px([[66, 846], [300, 846], [300, 975], [160, 1000], [80, 1050], [62, 1000]]),
    ],
    content: { observation: ["Near her feet, the sari falls in heavy folds, with its gold border turning at the hem."], interpretation: ["The careful light and shade on the folds shows how closely the painter studied fabric."], context: [] },
    reviewStatus: 'draft',
    related: ['sari', 'feet', 'steps'],
  },
  {
    id: "feet",
    title: "Bare feet and anklet",
    priority: 8,
    shapes: [
      px([[160, 972], [312, 972], [312, 1048], [160, 1048]]),
    ],
    content: { observation: ["Her feet are bare on the pale stone step, and a gold anklet circles one ankle."], interpretation: ["Bare feet on cool stone suggest a private, unhurried moment at home rather than a public occasion."], context: [] },
    reviewStatus: 'draft',
    related: ['jewellery', 'steps', 'pleats'],
  },
  {
    id: "hamsa",
    title: "The Hamsa",
    priority: 6,
    shapes: [
      px([[470, 350], [560, 330], [610, 310], [662, 312], [650, 420], [610, 470], [530, 500], [470, 460]]),
    ],
    content: { observation: ["A white swan stands on a large green leaf on top of the pedestal, with its wings slightly raised."], interpretation: ["The swan bends towards her as if it is in the middle of speaking. You can read the painting as the moment the message is delivered."], context: [{ text: "In the Mahabharata, King Nala catches a swan with golden wings. It promises to speak of him to Damayanti, flies to her city, and tells her about Nala in human speech.", source: MB }] },
    reviewStatus: 'draft',
    related: ['hamsa-head', 'face', 'lotus-leaf'],
  },
  {
    id: "hamsa-head",
    title: "The swan's head",
    priority: 9,
    shapes: [
      px([[486, 288], [530, 280], [556, 300], [556, 350], [530, 352], [486, 318]]),
    ],
    content: { observation: ["The swan's long neck curves up and its head, with an orange beak, turns towards Damayanti."], interpretation: ["The turned head creates a line of attention between the two figures, as if the swan is speaking to her."], context: [] },
    reviewStatus: 'draft',
    related: ['face', 'hamsa', 'gesture'],
  },
  {
    id: "lotus-leaf",
    title: "Leaf under the swan",
    priority: 6,
    shapes: [
      px([[476, 470], [620, 470], [628, 520], [600, 566], [500, 566], [476, 520]]),
    ],
    content: { observation: ["The swan stands on a large green leaf laid over the top of the pedestal."], interpretation: ["The fresh green leaf sets off the white swan and links it to the water of the pond below."], context: [] },
    reviewStatus: 'draft',
    related: ['pond', 'hamsa', 'hanging-leaf'],
  },
  {
    id: "hanging-leaf",
    title: "Leaf on the pedestal",
    priority: 6,
    shapes: [
      px([[546, 672], [640, 652], [682, 672], [680, 760], [610, 762], [548, 700]]),
    ],
    content: { observation: ["A green leaf hangs over the side of the pedestal."], interpretation: ["Small natural touches like this soften the hard stone of the pedestal."], context: [] },
    reviewStatus: 'draft',
    related: ['lotus-leaf', 'pedestal', 'pond'],
  },
  {
    id: "column",
    title: "Fluted column",
    priority: 2,
    shapes: [
      px([[84, 0], [242, 0], [242, 272], [84, 272]]),
    ],
    content: { observation: ["A tall column with vertical grooves rises behind her and runs out of the top of the picture."], interpretation: ["The column suggests a grand palace setting and gives the scene its height."], context: [] },
    reviewStatus: 'draft',
    related: ['column-base', 'carved-ledge', 'garden'],
  },
  {
    id: "column-base",
    title: "Base of the column",
    priority: 3,
    shapes: [
      px([[34, 272], [246, 272], [246, 492], [34, 492]]),
    ],
    content: { observation: ["The base of the column is carved with a band of petal-like forms above stepped mouldings."], interpretation: ["The petal carving echoes the lotuses in the pond, linking the built palace and the garden."], context: [] },
    reviewStatus: 'draft',
    related: ['pond', 'column', 'quatrefoil'],
  },
  {
    id: "carved-ledge",
    title: "Carved ledge",
    priority: 2,
    shapes: [
      px([[0, 496], [440, 496], [440, 586], [0, 586]]),
    ],
    content: { observation: ["A stone ledge with a carved band runs behind her at waist height."], interpretation: ["The ledge separates the terrace from the garden and gives her somewhere to lean while she listens."], context: [] },
    reviewStatus: 'draft',
    related: ['resting-hands', 'red-wall', 'column-base'],
  },
  {
    id: "red-wall",
    title: "Red wall",
    priority: 1,
    shapes: [
      px([[0, 586], [440, 586], [440, 822], [0, 822]]),
    ],
    content: { observation: ["Below the ledge, a deep red wall fills the space behind her."], interpretation: ["The red wall echoes the colour of her sari, so she almost blends into the palace around her."], context: [] },
    reviewStatus: 'draft',
    related: ['sari', 'carved-ledge', 'steps'],
  },
  {
    id: "pedestal",
    title: "The pedestal",
    priority: 2,
    shapes: [
      px([[418, 520], [690, 520], [690, 1040], [418, 1040]]),
    ],
    content: { observation: ["An octagonal stone pedestal with arched panels holds the swan at her height."], interpretation: ["Raising the swan to her eye level makes the meeting feel like a conversation between equals."], context: [] },
    reviewStatus: 'draft',
    related: ['hamsa', 'quatrefoil', 'hanging-leaf'],
  },
  {
    id: "quatrefoil",
    title: "Carved flower panels",
    priority: 4,
    shapes: [
      px([[440, 866], [690, 866], [690, 944], [440, 944]]),
    ],
    content: { observation: ["Near the bottom of the pedestal, square panels are carved with four-petalled flowers."], interpretation: ["The repeated carved flowers add rhythm and fine detail to the plain stone."], context: [] },
    reviewStatus: 'draft',
    related: ['pedestal', 'column-base', 'pond'],
  },
  {
    id: "steps",
    title: "Stone steps",
    priority: 1,
    shapes: [
      px([[0, 846], [64, 846], [62, 1000], [80, 1050], [160, 1000], [300, 1050], [440, 1050], [440, 1200], [0, 1200]]),
    ],
    content: { observation: ["She stands on pale stone steps that lead down towards the water. A lotus leaf lies on the lowest step."], interpretation: ["The steps lead the eye down and out of the palace towards the garden and the pond."], context: [] },
    reviewStatus: 'draft',
    related: ['feet', 'pond', 'pleats'],
  },
  {
    id: "pond",
    title: "Pond and lotus buds",
    priority: 3,
    shapes: [
      px([[430, 1044], [690, 1044], [690, 1200], [430, 1200]]),
    ],
    content: { observation: ["In the lower right, pink lotus buds rise from the dark water of a pond among floating leaves."], interpretation: ["Closed lotus buds can be read as something about to open, like a feeling that has not yet been spoken."], context: [] },
    reviewStatus: 'draft',
    related: ['lotus-leaf', 'column-base', 'garden'],
  },
  {
    id: "garden",
    title: "Garden and trees",
    priority: 1,
    shapes: [
      px([[246, 0], [690, 0], [690, 300], [246, 300]]),
      px([[0, 0], [84, 0], [84, 480], [0, 480]]),
    ],
    content: { observation: ["Behind the terrace, trees in reds, browns and greens fill the background, softly painted."], interpretation: ["The quiet garden gives the scene a private, calm mood, as if this conversation is happening away from the rest of the palace."], context: [] },
    reviewStatus: 'draft',
    related: ['pond', 'column', 'face'],
  },
  {
    id: "signature",
    title: "The painter's signature",
    priority: 9,
    shapes: [
      px([[14, 1160], [120, 1160], [120, 1198], [14, 1198]]),
    ],
    content: { observation: ["In the lower left corner, the painter's signature and a date are painted in small letters."], interpretation: ["A signature this small does not compete with the scene; it quietly records who made the painting and when."], context: [] },
    reviewStatus: 'draft',
    related: ['face', 'sari', 'hamsa'],
  },
];

/**
 * Default exploration order used by "Explore next" when a region has no
 * `related` list. This is a reading order (figure first, then setting),
 * not a claim about meaning. Edit freely.
 */
export const DEFAULT_ORDER: string[] = ['face',  'hamsa-head',  'gesture',  'hamsa',  'jewellery',  'hair-flower',  'resting-hands',  'lotus-leaf',  'sari',  'pallu',  'zari-border',  'blouse',  'sleeve-border',  'feet',  'pleats',  'pedestal',  'quatrefoil',  'hanging-leaf',  'column',  'column-base',  'carved-ledge',  'red-wall',  'steps',  'pond',  'garden',  'signature'];

export const REGION_BY_ID: Record<string, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export function isPlaceholder(region: Region): boolean {
  const c = region.content;
  return [...c.observation, ...c.interpretation, ...c.context.flatMap((x) => [x.text, x.source])].some((t) => t.includes(NEEDS_INPUT_MARKER));
}
