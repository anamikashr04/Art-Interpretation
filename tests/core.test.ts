import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DwellDetector } from '../src/services/dwell.ts';
import { findCandidate, hitTest, pointInPolygon, viewportToArtwork } from '../src/services/regionMapping.ts';
import { fitRidge, predict } from '../src/services/regression.ts';
import { recommend } from '../src/services/recommendationEngine.ts';
import { extractFeatures, FEATURE_COUNT } from '../src/services/gazeFeatures.ts';
import { calibrationTargets, runCalibration, type FrameSource } from '../src/services/calibration.ts';
import { paintingRect } from '../src/services/layout.ts';
import { toCSV, toJSON } from '../src/services/exportSession.ts';
import { DEFAULT_ORDER, REGIONS } from '../src/data/regions.ts';
import type { FaceFrame, SessionRecord } from '../src/types/index.ts';
import { resetSeed, simulateFace } from './simulatedFace.ts';

const ASPECT = 1200 / 690;

test('viewport to artwork mapping follows the displayed rectangle', () => {
  const rect = { left: 100, top: 50, width: 400, height: 696 };
  assert.deepEqual(viewportToArtwork(100, 50, rect), { x: 0, y: 0 });
  assert.deepEqual(viewportToArtwork(500, 746, rect), { x: 1, y: 1 });
  const mid = viewportToArtwork(300, 398, rect)!;
  assert.ok(Math.abs(mid.x - 0.5) < 1e-9 && Math.abs(mid.y - 0.5) < 1e-9);
  // Same artwork point after a resize maps to the same region.
  const rect2 = { left: 0, top: 0, width: 800, height: 1392 };
  const a = viewportToArtwork(100 + 0.5 * 400, 50 + 0.2 * 696, rect)!;
  const b = viewportToArtwork(0.5 * 800, 0.2 * 1392, rect2)!;
  assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9);
});

test('point in polygon', () => {
  const sq = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
  assert.equal(pointInPolygon({ x: 0.5, y: 0.5 }, sq), true);
  assert.equal(pointInPolygon({ x: 1.5, y: 0.5 }, sq), false);
});

test('regions: details hit where traced on the supplied image', () => {
  const at = (px: number, py: number) => hitTest(REGIONS, { x: px / 690, y: py / 1200 })?.id ?? null;
  assert.equal(at(310, 270), 'face');
  assert.equal(at(580, 390), 'hamsa');
  assert.equal(at(220, 700), 'sari');
  assert.equal(at(280, 330), 'jewellery'); // necklace overlaps the sari; higher priority wins
  assert.equal(at(480, 760), 'pedestal');
  assert.equal(at(620, 710), 'hanging-leaf');
  assert.equal(at(550, 1120), 'pond');
  assert.equal(at(520, 300), 'hamsa-head');
  assert.equal(at(60, 1180), 'signature');
  assert.equal(at(550, 120), 'garden');
});

test('all region ids are unique and the default order covers every region', () => {
  const ids = REGIONS.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(DEFAULT_ORDER.includes(id), `missing from DEFAULT_ORDER: ${id}`);
  for (const r of REGIONS) for (const s of r.shapes) for (const p of s) assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1);
});

test('hysteresis keeps the sticky region near its edge', () => {
  // Just outside the face polygon's right edge (x ~ 0.55), inside the garden.
  const p = { x: 0.555, y: 0.2 };
  assert.equal(findCandidate(REGIONS, p, null, 0.04, ASPECT)?.id, 'garden');
  assert.equal(findCandidate(REGIONS, p, 'face', 0.04, ASPECT)?.id, 'face');
  // Far away: sticky is released.
  assert.equal(findCandidate(REGIONS, { x: 0.8, y: 0.05 }, 'face', 0.04, ASPECT)?.id, 'garden');
});

test('dwell triggers only after the threshold, tolerates short gaps, and respects cooldown', () => {
  const d = new DwellDetector({ dwellMs: 1500, gapToleranceMs: 300, cooldownMs: 1000 });
  let t = 0;
  let trig = null;
  for (; t < 1400; t += 33) assert.equal(d.update(t, 'face', true, null), null);
  // Short blink gap.
  d.update(t, null, false, null);
  t += 33;
  for (; t < 1600 && !trig; t += 33) trig = d.update(t, 'face', true, null);
  assert.ok(trig, 'should trigger after 1.5 s');
  assert.equal(trig!.regionId, 'face');
  assert.ok(trig!.dwellMs >= 1500);
  // Same region as active never triggers again.
  for (let i = 0; i < 100; i++, t += 33) assert.equal(d.update(t, 'face', true, 'face'), null);
});

test('dwell resets when gaze moves to another region for longer than the gap tolerance', () => {
  const d = new DwellDetector({ dwellMs: 1500, gapToleranceMs: 200, cooldownMs: 0 });
  let t = 0;
  for (; t < 1000; t += 33) d.update(t, 'face', true, null);
  for (; t < 1500; t += 33) assert.equal(d.update(t, 'hamsa', true, null), null);
  // Now on hamsa since ~1200 ms; it must not trigger before ~2700 ms.
  let fired: number | null = null;
  for (; t < 3500 && fired === null; t += 33) if (d.update(t, 'hamsa', true, null)) fired = t;
  assert.ok(fired !== null && fired >= 2700, `fired at ${fired}`);
});

test('dwell does not trigger on invalid estimates', () => {
  const d = new DwellDetector({ dwellMs: 500, gapToleranceMs: 200, cooldownMs: 0 });
  for (let t = 0; t < 3000; t += 33) assert.equal(d.update(t, null, false, null), null);
});

test('ridge regression recovers a linear mapping', () => {
  const X: number[][] = [];
  const yx: number[] = [];
  const yy: number[] = [];
  for (let i = 0; i < 50; i++) {
    const a = Math.sin(i), b = Math.cos(i * 1.3);
    X.push([a, b]);
    yx.push(100 + 300 * a);
    yy.push(50 - 200 * b);
  }
  const m = fitRidge(X, yx, yy, 1e-6);
  const p = predict(m, [0.5, -0.25]);
  assert.ok(Math.abs(p.x - 250) < 1);
  assert.ok(Math.abs(p.y - 100) < 1);
});

test('feature extraction: null without a face, null on blink, fixed length otherwise', () => {
  assert.equal(extractFeatures({ landmarks: undefined, blendshapes: undefined, matrix: undefined, aspect: 4 / 3 }), null);
  const blink = simulateFace(0.5, 0.5, 0.01, true);
  assert.equal(extractFeatures({ landmarks: blink.landmarks, blendshapes: blink.blendshapes, matrix: blink.matrix, aspect: 4 / 3 }), null);
  const f = simulateFace(0.2, 0.7);
  const v = extractFeatures({ landmarks: f.landmarks, blendshapes: f.blendshapes, matrix: f.matrix, aspect: 4 / 3 });
  assert.ok(v && v.length === FEATURE_COUNT);
});

test('recommendations are deterministic, skip current and explored, then complete', () => {
  const ids = REGIONS.map((r) => r.id);
  assert.equal(recommend(REGIONS, DEFAULT_ORDER, null, new Set())?.id, DEFAULT_ORDER[0]);
  assert.equal(recommend(REGIONS, DEFAULT_ORDER, 'face', new Set(['face']))?.id, DEFAULT_ORDER[1]);
  const r = recommend(REGIONS, DEFAULT_ORDER, 'gesture', new Set(['gesture']));
  assert.notEqual(r?.id, 'gesture');
  assert.equal(recommend(REGIONS, DEFAULT_ORDER, 'garden', new Set(ids)), null);
  // related list takes precedence when supplied
  const custom = REGIONS.map((x) => (x.id === 'face' ? { ...x, related: ['garden'] } : x));
  assert.equal(recommend(custom, DEFAULT_ORDER, 'face', new Set(['face']))?.id, 'garden');
});

test('calibration pipeline fits on simulated features and reports validation error (simulation only)', async () => {
  resetSeed(7);
  const viewport = { width: 1440, height: 900 };
  let target = { x: 720, y: 450 };
  const listeners = new Set<(f: FaceFrame) => void>();
  const src: FrameSource = {
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  let t = 0;
  const timer = setInterval(() => {
    t += 33;
    const f = simulateFace(target.x / viewport.width, target.y / viewport.height, 0.02);
    const features = extractFeatures({ landmarks: f.landmarks, blendshapes: f.blendshapes, matrix: f.matrix, aspect: 4 / 3 });
    listeners.forEach((l) => l({ t, features }));
  }, 5);
  try {
    const out = await runCalibration(
      src,
      viewport,
      (ti) => {
        target = { x: ti.x, y: ti.y };
      },
      new AbortController().signal,
      { settleMs: 20, sampleMs: 150 },
    );
    assert.ok(out.result.samplesUsed > 9 * 8);
    assert.ok(Number.isFinite(out.result.meanErrorPx));
    // With low simulated noise the fitted model should land near the targets.
    assert.ok(out.result.meanErrorPx < 120, `mean error ${out.result.meanErrorPx}px`);
  } finally {
    clearInterval(timer);
  }
});

test('calibration fails honestly when no face is visible', async () => {
  const src: FrameSource = {
    subscribe(l) {
      const id = setInterval(() => l({ t: 0, features: null }), 5);
      return () => clearInterval(id);
    },
  };
  await assert.rejects(
    runCalibration(src, { width: 1000, height: 800 }, () => undefined, new AbortController().signal, { settleMs: 5, sampleMs: 30, maxRetriesPerPoint: 0 }),
    (e: Error & { reason?: string }) => e.reason === 'face-lost',
  );
});

test('exports contain only events and no gaze coordinates', () => {
  const s: SessionRecord = {
    sessionId: 'S1',
    startedAt: '2026-01-01T00:00:00.000Z',
    endedAt: null,
    appVersion: '0.1.0',
    mode: 'gaze',
    reflection: 'A note, with "quotes"',
    events: [
      { sessionId: 'S1', seq: 1, type: 'region_selected_gaze', time: 't', elapsedMs: 10, data: { regionId: 'face', dwellMs: 1800 } },
      { sessionId: 'S1', seq: 2, type: 'region_selected_manual', time: 't', elapsedMs: 20, data: { regionId: 'sari', method: 'pointer' } },
    ],
  };
  const csv = toCSV([s]);
  assert.ok(csv.split('\r\n')[0] === 'sessionId,seq,type,time,elapsedMs,data');
  assert.ok(csv.includes('region_selected_gaze') && csv.includes('region_selected_manual'));
  assert.ok(csv.includes('reflection_text'));
  const json = JSON.parse(toJSON([s]));
  assert.equal(json.sessions[0].events.length, 2);
  assert.ok(!/"(x|y|gazeX|gazeY|landmarks|features)"/.test(toJSON([s])));
});

test('panel blocks keep observation, interpretation and context separate; narration matches them exactly', async () => {
  const { panelBlocks, narrationText, SECTION_LABELS } = await import('../src/services/panelContent.ts');
  const region = {
    ...REGIONS[0],
    content: {
      observation: ['Obs A.'],
      interpretation: ['Reading B.'],
      context: [{ text: 'Fact C.', source: 'Ref D' }],
    },
  };
  const blocks = panelBlocks(region);
  const kinds = blocks.map((b) => (b.kind === 'para' ? `para:${b.layer}` : b.kind));
  assert.deepEqual(kinds, ['title', 'section', 'para:observation', 'section', 'note', 'para:interpretation', 'section', 'para:context', 'source']);
  const narrated = narrationText(region);
  assert.equal(narrated.length, blocks.length);
  blocks.forEach((b, i) => assert.ok(narrated[i].startsWith(b.text)));
  // Empty layers are neither shown nor read.
  const onlyObs = { ...region, content: { observation: ['Obs A.'], interpretation: [], context: [] } };
  assert.ok(!narrationText(onlyObs).some((t) => t.includes(SECTION_LABELS.interpretation)));
});

test('every context item in the content file has a source', () => {
  for (const r of REGIONS) for (const c of r.content.context) assert.ok(c.source.trim().length > 0, `${r.id} context without source`);
});

test('every region has Hindi text, and Hindi narration matches the Hindi panel', async () => {
  const { panelBlocks, narrationText } = await import('../src/services/panelContent.ts');
  const { localizeRegion } = await import('../src/i18n.ts');
  for (const r of REGIONS) {
    const hi = localizeRegion(r, 'hi');
    assert.notEqual(hi.title, r.title, `${r.id} has no Hindi title`);
    assert.equal(hi.shapes, r.shapes);
    const blocks = panelBlocks(r, 'hi');
    const spoken = narrationText(r, 'hi');
    assert.equal(spoken.length, blocks.length);
    assert.equal(spoken[0], `${hi.title}।`);
    assert.ok(blocks.every((b) => /[\u0900-\u097F]/.test(b.text) || b.kind === 'source'), `${r.id} has untranslated text`);
  }
});

test('calibration targets follow the painting on wide screens (e.g. 1920 x 1080 laptop)', () => {
  const vp = { width: 1920, height: 1080 };
  const r = paintingRect(vp.width, vp.height)!;
  // Painting fills the height, left of the 440 px reader panel.
  assert.equal(r.h, 1080);
  assert.ok(r.x + r.w <= 1920 - 440);
  const t = calibrationTargets(vp, r);
  const inside = (p: { x: number; y: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  assert.equal(t.calibrate.filter(inside).length, 12);
  assert.equal(t.calibrate.filter((p) => p.x > 1920 - 440).length, 3);
  t.validate.forEach((p, i) => assert.equal(inside(p), t.inPainting[i]));
  // Narrow screens stack the layout: fall back to the full-screen grid.
  assert.equal(paintingRect(800, 1000), null);
  assert.equal(calibrationTargets({ width: 800, height: 1000 }, null).calibrate.length, 9);
});

test('head-pointer model: picks up targets from head angles; outlier frames dropped', async () => {
  const { cleanSamples, fitWithModelSelection, headOnly, predictGaze } = await import('../src/services/regression.ts');
  const targets = [[100, 100], [500, 100], [900, 100], [100, 500], [500, 500], [900, 500], [100, 900], [500, 900], [900, 900]];
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  const frame = (x: number, y: number) => {
    const f = new Array(26).fill(0).map(() => rnd() * 0.5); // noisy eyes
    f[9] = (x - 500) / 2000 + rnd() * 0.002; f[10] = (y - 500) / 2000 + rnd() * 0.002; // yaw, pitch
    f[15] = 0.5 + f[9] * 0.1; f[16] = 0.5 + f[10] * 0.1; f[17] = 0.1;
    return f;
  };
  const samples = targets.flatMap(([x, y], g) => cleanSamples([...Array(30)].map(() => frame(x, y))).map((features) => ({ group: g, features, x, y })));
  const full = fitWithModelSelection(samples, [0.01, 0.1, 1]).model;
  const head = fitWithModelSelection(samples.map((s) => ({ ...s, features: headOnly(s.features) })), [0.01, 0.1, 1]).model;
  const p = predictGaze({ kind: 'head', full, head }, frame(300, 700));
  assert.ok(Math.hypot(p.x - 300, p.y - 700) < 40, JSON.stringify(p));
  const kept = cleanSamples([...Array(20)].map((_, i) => (i === 15 ? frame(5000, 5000) : frame(100, 100))));
  assert.ok(kept.length < 20 && kept.every((f) => Math.abs(f[9]) < 1));
});

test('lenient area selection: an estimate just outside a small detail still selects it', async () => {
  const { areaCandidate, hitTest } = await import('../src/services/regionMapping.ts');
  const { REGIONS } = await import('../src/data/regions.ts');
  const { ARTWORK } = await import('../src/data/artwork.ts');
  const aspect = ARTWORK.naturalWidth / ARTWORK.naturalHeight;
  // A point a little left of the swan's head, on the garden.
  const p = { x: 474 / 690, y: 300 / 1200 };
  assert.notEqual(hitTest(REGIONS, p)?.id, 'hamsa-head');
  // Selects the swan (head or body) rather than the garden behind it.
  assert.ok(['hamsa-head', 'hamsa'].includes(areaCandidate(REGIONS, p, null, 40 / 690, aspect)?.id ?? ''));
});

test('smart suggestions follow what the visitor lingers on, and explain why', async () => {
  const { recommendSmart } = await import('../src/services/recommendationEngine.ts');
  assert.equal(recommendSmart(REGIONS, DEFAULT_ORDER, null, new Map())?.reason, 'start');
  // Long time on clothing details while on a non-clothing detail -> a clothing detail, reason "theme".
  const sec = new Map([['sari', 40], ['zari-border', 30], ['pallu', 25], ['garden', 3]]);
  const s = recommendSmart(REGIONS, DEFAULT_ORDER, 'garden', sec)!;
  assert.ok(['blouse', 'sleeve-border', 'pleats'].includes(s.region.id), s.region.id);
  // Never suggests explored or current details.
  assert.ok(!sec.has(s.region.id) && s.region.id !== 'garden');
  // Related link wins when time is spread evenly.
  const r = recommendSmart(REGIONS, DEFAULT_ORDER, 'face', new Map([['face', 5]]))!;
  assert.equal(r.region.id, 'hamsa-head'); assert.equal(r.reason, 'related');
});
