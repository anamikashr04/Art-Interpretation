// Headless browser end-to-end checks for LOOK CLOSER.
// Usage: node tests/e2e/run-e2e.mjs <baseUrl> <screenshotDir>
// The build under test must use tests/e2e/mediapipeStub.ts in place of
// @mediapipe/tasks-vision (simulated face input). See tests/e2e/README.md.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const SHOTS = process.argv[3] ?? './e2e-shots';
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

const trackStreams = () => {
  window.__streams = [];
  const orig = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
  if (orig) {
    navigator.mediaDevices.getUserMedia = async (c) => {
      const s = await orig(c);
      window.__streams.push(s);
      return s;
    };
  }
  window.__cameraRequests = 0;
  const o2 = navigator.mediaDevices?.getUserMedia;
  if (o2) {
    navigator.mediaDevices.getUserMedia = async (c) => {
      window.__cameraRequests++;
      return o2(c);
    };
  }
};

async function openDetails(page) {
  const open = await page.evaluate(() => document.querySelector('.all-details')?.open ?? false);
  if (!open) await page.locator('.all-details summary').click();
}

// Visitor sessions are kept in memory only (never written to storage).
async function logs(page) {
  return page.evaluate(() => [window.__artseeSession?.()].filter(Boolean));
}
async function stored(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('look-closer:sessions:v1') ?? '[]'));
}

async function regionCenter(page, px, py) {
  const r = await page.locator('.art-frame').boundingBox();
  return { x: r.x + (px / 690) * r.width, y: r.y + (py / 1200) * r.height };
}

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
});

// ---------------- 1. Manual path ----------------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(trackStreams);
  await page.addInitScript(() => {
    window.__spoken = [];
    window.__spokenLang = [];
    const orig = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (u) => {
      window.__spoken.push(u.text);
      window.__spokenLang.push(u.lang);
      return orig(u);
    };
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE);
  await page.screenshot({ path: `${SHOTS}/01-welcome.png` });
  { const w = await page.locator('.academic').innerText(); check('welcome states academic use, no recording, no prototype count', /academic purposes only/i.test(w) && /nothing is recorded, saved or uploaded/i.test(w) && !/1 of 2/.test(await page.evaluate(() => document.body.innerText)), w); }
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.screenshot({ path: `${SHOTS}/02-camera-intro.png` });
  check('camera not requested before user action', (await page.evaluate(() => window.__cameraRequests)) === 0);
  await page.getByRole('button', { name: 'Continue without camera' }).click();
  await page.waitForSelector('.art-frame img');
  await page.waitForFunction(() => document.querySelector('.art-frame img').complete, null, { timeout: 10000 }).catch(() => {});
  const imgOk = await page.evaluate(() => {
    const img = document.querySelector('.art-frame img');
    return img.complete && img.naturalWidth === 690 && img.naturalHeight === 1200 && img.getAttribute('src').endsWith('images/hamse-damayanti.png');
  });
  check('exact artwork file loads at 690x1200', imgOk);
  const box = await page.locator('.art-frame').boundingBox();
  check('artwork aspect ratio preserved', Math.abs(box.width / box.height - 690 / 1200) < 0.01, `${box.width.toFixed(0)}x${box.height.toFixed(0)}`);
  const panelBox = await page.locator('.reader').boundingBox();
  check('panel does not cover the painting', panelBox.x >= box.x + box.width - 1);
  const stageBox = await page.locator('.stage').boundingBox();
  const ratio = stageBox.width / 1440;
  check('stage takes about 65-70% of width', ratio > 0.6 && ratio < 0.72, ratio.toFixed(2));
  check('camera not requested in manual mode', (await page.evaluate(() => window.__cameraRequests)) === 0);
  check('status shows manual mode', (await page.locator('.reader-status').innerText()).includes('Click to explore'));
  check('painting fills the full screen height', Math.abs(box.height - 900) <= 2, `${box.height}px of 900px`);
  await page.screenshot({ path: `${SHOTS}/03-manual-start.png` });

  // pointer selection on the face
  const face = await regionCenter(page, 310, 270);
  await page.mouse.click(face.x, face.y);
  await page.waitForSelector('.reader h2:has-text("Damayanti\'s face")');
  check('click on face opens its interpretation', true);
  check('opened-by label says Selected', (await page.locator('.detail-origin').innerText()) === 'Selected');
  await page.screenshot({ path: `${SHOTS}/04-manual-face.png` });

  // keyboard selection via list
  await openDetails(page);
  await page.locator('.all-details li button', { hasText: 'The Hamsa' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.reader h2:has-text("The Hamsa")');
  check('keyboard selection from list works', true);
  const focused = await page.evaluate(() => document.activeElement?.tagName + ':' + document.activeElement?.textContent);
  check('focus moves to new heading after keyboard selection', focused.startsWith('H2:'), focused);

  // recommendation
  const sugg = await page.locator('.next-link').innerText();
  await page.locator('.next-link').click();
  const h2 = await page.locator('.reader h2').innerText();
  check('Explore next opens the suggested detail', sugg.includes(h2), `${sugg.replace(/\s+/g, ' ')} -> ${h2}`);
  check('no Gaze Lock in manual mode', (await page.getByRole('button', { name: /Lock gaze/ }).count()) === 0);

  // audio: honest state
  await page.getByRole('button', { name: /Read aloud/ }).click();
  check('Read aloud toggle shows On', (await page.getByRole('button', { name: /Read aloud/ }).getAttribute('aria-pressed')) === 'true');
  await page.waitForTimeout(4600);
  const audioStatus = await page.locator('.audio-line').innerText();
  const spoken = (await page.evaluate(() => window.__spoken.join(' '))).replace(/\s+/g, ' ').trim();
  const shown = (await page.locator('.reader article').evaluate((el) => [...el.querySelectorAll('h2, h3, p:not(.detail-origin)')].map((n) => n.textContent.trim()).join(' ')))
    .replace(/\s+/g, ' ')
    .trim();
  const norm = (t) => t.replace(/[.\s]+/g, ' ').trim();
  check('narration text equals the text shown in the panel', norm(spoken) === norm(shown), `${spoken.slice(0, 80)}…`);
  check('audio status reported honestly (headless has no TTS voice)', audioStatus.length > 0, audioStatus);

  const all = await logs(page);
  const ev = all.at(-1).events.map((e) => e.type);
  check('manual selections logged as region_selected_manual', ev.filter((t) => t === 'region_selected_manual').length === 2);
  check('recommendation selection logged separately', ev.includes('recommendation_selected') && ev.includes('recommendation_impression'));
  check('no gaze events in manual session', !ev.includes('region_selected_gaze'));
  check('visitor session not saved to browser storage', (await stored(page)).length === 0);
  check('no page errors (manual)', errors.length === 0, errors.join(' | '));

  // Recorded voice plays when a recording exists (test build has en/face.wav)
  await openDetails(page);
  await page.locator('.all-details li button', { hasText: "Damayanti's face" }).click();
  await page.waitForTimeout(1200);
  const recLine = await page.locator('.audio-line').innerText();
  check('own recording plays when available', recLine.includes('recording'), recLine);

  // Language switch: Hindi text and Hindi narration
  await page.evaluate(() => (window.__spoken = []));
  await page.getByRole('button', { name: 'हिंदी' }).click();
  await page.waitForTimeout(600);
  const hiTitle = await page.locator('.reader h2').innerText();
  check('Hindi switch changes the detail text', hiTitle === 'दमयंती का चेहरा', hiTitle);
  const hiSpoken = await page.evaluate(() => window.__spoken.join(' '));
  check('Hindi narration reads the Hindi text', hiSpoken.startsWith('दमयंती का चेहरा।'), hiSpoken.slice(0, 40));
  const hiLang = await page.evaluate(() => window.__spokenLang?.at(-1));
  check('Hindi narration uses a Hindi voice setting', hiLang?.startsWith('hi'), String(hiLang));
  await page.screenshot({ path: `${SHOTS}/05b-hindi.png` });
  await page.getByRole('button', { name: 'English' }).click();

  // turn read aloud off again; R shortcut toggles it
  await page.keyboard.press('r');
  check('R shortcut toggles read aloud', (await page.getByRole('button', { name: /Read aloud/ }).getAttribute('aria-pressed')) === 'false');

  // explore everything -> completion state
  await openDetails(page);
  const allBtns = page.locator('.all-details li button');
  const nAll = await allBtns.count();
  for (let i = 0; i < nAll; i++) await allBtns.nth(i).click();
  check('completion state when all explored', (await page.locator('.next-done').count()) === 1);
  await page.screenshot({ path: `${SHOTS}/05-manual-complete.png` });

  await page.getByRole('button', { name: 'Finish' }).click();
  const items = await page.locator('.journey li').count();
  check(`summary lists only explored regions (${nAll} unique)`, items === nAll && nAll >= 20, String(items));
  await page.screenshot({ path: `${SHOTS}/06-summary.png` });
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.waitForSelector('text=Thank you for taking part.');
  const after = (await logs(page)).at(-1);
  check('session end + reflection status logged', after.endedAt && after.events.some((e) => e.type === 'reflection' && e.data.completed === false));
  await ctx.close();
}

// ---------------- 2. Gaze path (simulated landmarks) ----------------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
  const page = await ctx.newPage();
  await page.addInitScript(trackStreams);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__spoken = [];
    window.__spokenLang = [];
    const orig = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (u) => {
      window.__spoken.push(u.text);
      window.__spokenLang.push(u.lang);
      return orig(u);
    };
  });
  await page.goto(`${BASE}/?researcher`);
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByRole('button', { name: 'Enable camera' }).click();
  const startBtn = page.getByRole('button', { name: 'Start calibration' });
  await startBtn.waitFor();
  await page.waitForFunction(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Start calibration');
    return b && !b.disabled;
  });
  check('face detected before calibration is enabled', true);
  await page.screenshot({ path: `${SHOTS}/07-camera-ready.png` });
  await startBtn.click();
  await page.screenshot({ path: `${SHOTS}/08-calibration-intro.png` });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.waitForSelector('.calib-dot');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/09-calibration-dot.png` });
  await page.waitForSelector('text=Calibration finished', { timeout: 60000 });
  const calText = await page.locator('.lead').innerText();
  check('calibration completes and reports measured error', /about \d+ px/.test(calText), calText);
  await page.screenshot({ path: `${SHOTS}/10-calibration-result.png` });
  await page.getByRole('button', { name: 'Continue to the painting' }).click();
  await page.waitForSelector('.art-frame');
  check('tracking pill shows eye tracking on', (await page.locator('.reader-status').innerText()).includes('Eye tracking on'));

  // Look at the Hamsa
  const hamsa = await regionCenter(page, 590, 400);
  await page.evaluate((t) => (window.__SIM__ = { target: t }), hamsa);
  const t0 = Date.now();
  await page.waitForTimeout(1100);
  const hl = await page.evaluate(() => {
    const g = document.querySelector('.hl[data-region="hamsa"]');
    return g ? parseFloat(getComputedStyle(g).getPropertyValue('--h')) || 0 : -1;
  });
  check('looked-at detail is highlighted while attention builds', hl > 0.3, String(hl));
  const marker = await page.evaluate(() => getComputedStyle(document.querySelector('.gaze-marker')).display);
  check('gaze marker shown on the painting', marker === 'block', marker);
  await page.screenshot({ path: `${SHOTS}/10b-gaze-dwell.png` });
  await page.waitForSelector('.reader h2:has-text("The Hamsa")', { timeout: 8000 });
  const latency = Date.now() - t0;
  check('steady gaze on the Hamsa opens it automatically', true, `${latency} ms`);
  check('dwell needed (no instant trigger)', latency >= 1000, `${latency} ms`);
  check('opened-by label says gaze', (await page.locator('.detail-origin').innerText()) === 'Opened by your gaze');
  await page.screenshot({ path: `${SHOTS}/11-gaze-hamsa.png` });
  check('camera self-view shown during gaze mode', await page.locator('.selfview video').isVisible());
  await page.locator('.selfview-min').click();
  check('self-view can be minimised', (await page.locator('.selfview').count()) === 0 && (await page.locator('.selfview-pill').isVisible()));
  await page.locator('.selfview-pill').click();
  check('self-view can be restored', await page.locator('.selfview video').isVisible());

  // Reading hold: moving to the face immediately should not switch within hold
  const face = await regionCenter(page, 310, 270);
  await page.evaluate((t) => (window.__SIM__ = { target: t }), face);
  await page.waitForTimeout(2500);
  check('reading hold prevents immediate switch', (await page.locator('.reader h2').innerText()) === 'The Hamsa');
  await page.waitForSelector('.reader h2:has-text("Damayanti\'s face")', { timeout: 10000 });
  check('after hold, steady gaze switches to the face', true);

  // Read aloud follows gaze: a newly gaze-opened detail is read automatically
  await page.getByRole('button', { name: /Read aloud/ }).click();
  await page.evaluate(() => (window.__spoken = []));
  await page.evaluate((t) => (window.__SIM__ = { target: t }), hamsa);
  await page.waitForSelector('.reader h2:has-text("The Hamsa")', { timeout: 10000 });
  await page.waitForTimeout(300);
  const autoSpoken = await page.evaluate(() => window.__spoken.join(' '));
  check('read aloud reads each gaze-opened detail', autoSpoken.startsWith('The Hamsa.'), autoSpoken.slice(0, 50));
  await page.screenshot({ path: `${SHOTS}/11b-read-aloud.png` });
  await page.getByRole('button', { name: /Read aloud/ }).click();
  await page.evaluate((t) => (window.__SIM__ = { target: t }), face);
  await page.waitForSelector('.reader h2:has-text("Damayanti\'s face")', { timeout: 10000 });

  // Gaze Lock
  await page.getByRole('button', { name: /Lock gaze/ }).click();
  const sari = await regionCenter(page, 220, 700);
  await page.evaluate((t) => (window.__SIM__ = { target: t }), sari);
  await page.waitForTimeout(7000);
  check('Gaze Lock keeps the detail while looking elsewhere', (await page.locator('.reader h2').innerText()) === "Damayanti's face");
  await page.screenshot({ path: `${SHOTS}/12-gaze-locked.png` });
  await page.getByRole('button', { name: /Lock gaze/ }).click();
  await page.waitForSelector('.reader h2:has-text("The sari")', { timeout: 8000 });
  check('after unlock, gaze switches to the sari', true);

  // Manual selection still works in gaze mode, and is logged as manual
  await openDetails(page);
  await page.locator('.all-details li button', { hasText: 'Jewellery' }).click();
  check('manual selection works during gaze mode', (await page.locator('.reader h2').innerText()) === 'Jewellery');

  // Rapid alternation between two regions should not trigger
  await page.waitForTimeout(4500);
  const garden = await regionCenter(page, 550, 120);
  const arch = await regionCenter(page, 560, 750);
  for (let i = 0; i < 12; i++) {
    await page.evaluate((t) => (window.__SIM__ = { target: t }), i % 2 ? garden : arch);
    await page.waitForTimeout(500);
  }
  { const h = await page.locator('.reader h2').innerText(); check('rapid switching between regions does not trigger', h === 'Jewellery', h); }

  // Face lost
  await page.evaluate(() => (window.__SIM__ = { facePresent: false }));
  await page.waitForTimeout(3500);
  const pill = await page.locator('.reader-status').innerText();
  check('tracking temporarily unavailable shown when face lost', pill.toLowerCase().includes('not visible'), pill);
  check('last interpretation retained when tracking lost', (await page.locator('.reader h2').innerText()) === 'Jewellery');
  await page.screenshot({ path: `${SHOTS}/13-face-lost.png` });
  await page.evaluate((t) => (window.__SIM__ = { target: t }), garden);
  await page.waitForTimeout(1000);
  check('tracking restored', (await page.locator('.reader-status').innerText()).includes('Eye tracking on'));

  // Researcher debug overlay
  await page.getByRole('button', { name: 'Researcher' }).click();
  await page.getByLabel('Show region outlines and dwell candidate').check();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/14-researcher-outlines.png` });
  await page.getByRole('button', { name: 'Researcher' }).click();
  await page.getByLabel('Show region outlines and dwell candidate').uncheck();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'This session · CSV' }).click()]);
  const csvPath = `${SHOTS}/export.csv`;
  await dl.saveAs(csvPath);
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'This session · JSON' }).click()]);
  await dl2.saveAs(`${SHOTS}/export.json`);
  await page.screenshot({ path: `${SHOTS}/15-researcher-panel.png` });
  await page.getByRole('button', { name: 'Close' }).click();

  const csv = fs.readFileSync(csvPath, 'utf8');
  check('CSV export has gaze and manual events as distinct types', csv.includes('region_selected_gaze') && csv.includes('region_selected_manual'));
  const exported = JSON.parse(fs.readFileSync(`${SHOTS}/export.json`, 'utf8'));
  const keys = JSON.stringify(exported);
  check('export contains no coordinates, landmarks or video', !/"(x|y|landmarks|features|frame|image)"\s*:/.test(keys));
  const evs = exported.sessions[0].events;
  const gazeEv = evs.filter((e) => e.type === 'region_selected_gaze');
  check('gaze events carry dwell durations', gazeEv.length >= 3 && gazeEv.every((e) => e.data.dwellMs >= 1200), gazeEv.map((e) => e.data.dwellMs).join(','));
  check('lock events logged', evs.filter((e) => e.type === 'gaze_lock').length === 2);
  check('tracking loss logged', evs.some((e) => e.type === 'tracking_error' && e.data.kind === 'face_not_visible'));
  check('calibration result logged', evs.some((e) => e.type === 'calibration' && e.data.status === 'completed'));

  // Finish -> camera released
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.waitForTimeout(300);
  const live = await page.evaluate(() => window.__streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length);
  check('camera tracks stopped after finishing', live === 0, `live tracks: ${live}`);
  const hidden = await page.evaluate(() => document.querySelectorAll('video').length);
  check('hidden video element removed', hidden === 0, String(hidden));
  check('no page errors (gaze)', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
await browser.close();

// ---------------- 3. Camera denied / unsupported ----------------
{
  const b2 = await chromium.launch({ args: ['--use-fake-device-for-media-stream'] });
  const ctx = await b2.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  // Simulate the participant pressing "Block" on the browser prompt.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Permission denied', 'NotAllowedError');
    };
  });
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByRole('button', { name: 'Enable camera' }).click();
  const alert = page.locator('.alert');
  await alert.waitFor({ timeout: 10000 });
  const text = await alert.innerText();
  check('denied camera shows the permission message', text.includes('Camera access was not allowed'), text);
  await page.screenshot({ path: `${SHOTS}/16-camera-denied.png` });
  await page.getByRole('button', { name: 'Continue with manual selection' }).click();
  await page.waitForSelector('.art-frame');
  check('manual mode works after camera denial', true);
  const ev = (await logs(page)).at(-1).events.filter((e) => e.type === 'camera_permission').map((e) => e.data.status);
  check('denial logged', ev.includes('denied'), ev.join(','));

  // Headless Chromium without a fake prompt reports NotSupportedError.
  const p2 = await (await b2.newContext()).newPage();
  await p2.goto(BASE);
  await p2.getByRole('button', { name: 'Begin' }).click();
  await p2.getByRole('button', { name: 'Enable camera' }).click();
  await p2.locator('.alert').waitFor({ timeout: 10000 });
  check('unsupported camera shows a clear message', (await p2.locator('.alert').innerText()).includes('cannot provide camera video'));
  await b2.close();
}

// ---------------- 4. Responsive ----------------
{
  const b3 = await chromium.launch();
  const ctx = await b3.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByRole('button', { name: 'Continue without camera' }).click();
  await page.waitForSelector('.art-frame');
  const face = await regionCenter(page, 310, 270);
  await page.mouse.click(face.x, face.y);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no horizontal scroll at 390px', sw <= 390, String(sw));
  await page.screenshot({ path: `${SHOTS}/17-mobile.png`, fullPage: true });
  // window resize keeps mapping aligned
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.waitForTimeout(300);
  const hamsa = await regionCenter(page, 590, 400);
  await page.mouse.click(hamsa.x, hamsa.y);
  check('mapping stays aligned after resize', (await page.locator('.reader h2').innerText()) === 'The Hamsa');
  await b3.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
fs.writeFileSync(`${SHOTS}/results.json`, JSON.stringify(results, null, 2));
process.exit(failed.length ? 1 : 0);
