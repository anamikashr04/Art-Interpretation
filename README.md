# ArtSee: Interactive Museum Experiences for Young Adults

A gaze-responsive art interpretation prototype for **Hamse Damayanti** (Raja Ravi Varma, 1899).
M.Des Capstone Project, NIFT Mumbai. Research artefact for controlled participant testing.

Look at a detail of the painting; when your attention rests on it (about 1.8 s) its interpretation opens. You can **read aloud** (English or Hindi), **lock gaze** on a detail (button or key `L`), or explore by mouse, touch or keyboard without the camera.

## Put it on GitHub and get a live link (GitHub Pages)

1. Upload **all** files in this folder, including the hidden `.github` folder (it holds the deploy workflow). The easiest way is the command line:
   ```bash
   cd art-interpretation
   git init && git add . && git commit -m "ArtSee prototype"
   git branch -M main
   git remote add origin https://github.com/anamikashr04/Art-Interpretation.git
   git push -u origin main
   ```
2. In the repository open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Open the **Actions** tab: the "Deploy to GitHub Pages" workflow installs, tests, downloads the face model and builds. After about two minutes the site is live at `https://anamikashr04.github.io/Art-Interpretation/`.
4. Open it in **Chrome or Edge on a laptop**, allow the camera, and calibrate. Use good front lighting and sit about an arm's length from the screen.

Every later push to `main` redeploys automatically. Do not upload `node_modules`, `dist` or `public/mediapipe`: the workflow creates them.

### Run it on your own laptop

```bash
npm install
npm run dev        # opens http://localhost:5173 (downloads the face model on first run)
npm test           # 17 unit tests
```

### Sound

Narration plays your own recording from `public/audio/<en|hi>/<detail>.mp3` if one exists, otherwise the browser voice reads the on-screen text. Chrome and Edge include English and Hindi voices; Edge's "Natural" Indian voices (Neerja, Swara) sound best. Choose the voice under **Researcher → Voice**. See `docs/RECORDING_SCRIPT.md` for recording your own voice.

---

## 1. Project purpose

The participant looks at a painting. The app estimates where on screen they are looking, maps that to a region of the painting, and opens an interpretation when their attention rests on one region for a set time. They can read, listen, follow an "Explore next" suggestion, or choose details by hand. The aim is to study how visitors observe, interpret and engage with artwork through gaze-responsive interpretation.

## 2. Technical architecture

Client-side only: React 19 + TypeScript + Vite. No backend, database, analytics, API keys or AI services.

```
camera (getUserMedia)            useCamera.ts
  └─ hidden <video> ─► MediaPipe Face Landmarker   services/gazeEngine.ts
        478 landmarks + blendshapes + head matrix
        └─ feature vector (26 numbers)             services/gazeFeatures.ts
             └─ ridge regression → screen px       services/regression.ts, calibration.ts
                  └─ One Euro smoothing             services/smoothing.ts
                       └─ viewport → artwork 0..1   services/regionMapping.ts
                            └─ region + hysteresis
                                 └─ dwell detector  services/dwell.ts
                                      └─ select(region, 'gaze')  App.tsx
manual click / keyboard ────────────────────────────► select(region, 'manual')
Explore next ───────────────────────────────────────► select(region, 'recommendation')
```

| Concern | File |
|---|---|
| Screen state, selection, gating | `src/App.tsx` |
| Camera lifecycle | `src/hooks/useCamera.ts` |
| Gaze orchestration | `src/hooks/useGazeTracking.ts` |
| Gaze engine | `src/services/gazeEngine.ts` |
| Calibration | `src/services/calibration.ts` |
| Artwork mapping | `src/services/regionMapping.ts` |
| Dwell logic | `src/services/dwell.ts` |
| Content and geometry (single source of truth) | `src/data/regions.ts`, `src/data/artwork.ts` |
| Panel text + narration text (one builder) | `src/services/panelContent.ts` |
| Narration | `src/hooks/useSpeechSynthesis.ts` |
| Recommendations | `src/services/recommendationEngine.ts` |
| Logging / export | `src/services/sessionLogger.ts`, `src/services/exportSession.ts` |
| Parameters | `src/config.ts` |

## 3. Prerequisites

- Node.js 20 or newer, npm
- A laptop/desktop with a webcam
- Chrome or Edge (recommended). Firefox and Safari should work but are untested.
- Internet access the first time you run the app locally (to install packages and download the model).

## 4. Installation

```bash
npm install
```

This creates `package-lock.json`. Commit it.

## 5. Local development

```bash
npm run dev
```

Open http://localhost:5173. `predev` runs `scripts/setup-assets.mjs` first (see §7). Camera access works on `localhost` without https.

Researcher mode: http://localhost:5173/?researcher

## 6. Production build

```bash
npm run build      # setup-assets, type-check, vite build → dist/
npm run preview    # serve dist/ locally on http://localhost:4173
npm test           # unit tests (node:test via tsx)
```

## 7. Gaze engine setup

**Engine:** [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), npm package `@mediapipe/tasks-vision` (Apache 2.0).

**What it returns:** per video frame, 478 normalised face landmarks including iris centres, 52 blendshape scores (including `eyeLookIn/Out/Up/Down`) and a 4 × 4 facial transformation matrix.

**What it does not return:** where you are looking on the screen. That is why this app adds its own calibration and regression (§8).

**Why not WebGazer.js:** it bundles its own regression but loads a face model from a third-party host at runtime and is GPL-3.0 licensed. MediaPipe matches the approach in the TCS report and can be fully self-hosted.

**Files required at runtime** (prepared automatically by `npm run setup-assets`, which runs before `dev` and `build`):

| File | Source |
|---|---|
| `public/mediapipe/wasm/vision_wasm_*` | Copied from `node_modules/@mediapipe/tasks-vision` |
| `public/mediapipe/face_landmarker.task` | Downloaded from `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task` (the URL in Google's official MediaPipe web samples). The script prints its size and SHA-256. |

Both are git-ignored and regenerated on each build (including on Vercel). If the download fails, save the file manually at that path. At runtime the app loads these from its own origin, so **no request leaves the browser during use**. Verify this yourself: DevTools → Network while using the app.

If the files are missing, the camera screen says "The camera works, but eye tracking could not start" and offers manual selection.

## 8. Calibration

1. After the camera starts, the app waits for 15 frames with a usable face before enabling **Start calibration**.
2. Nine dots (3 × 3 grid at 10/50/90% of the window). For each: 0.9 s to settle, then 1.1 s of recording real feature vectors. A dot is retried up to twice if fewer than 8 usable frames were captured, then calibration fails with a clear message.
3. A ridge regression maps features → screen x/y. The penalty is chosen by leave-one-dot-out cross-validation.
4. **Accuracy check:** four further dots that were not used for fitting. The app reports the measured mean distance (px and % of the screen diagonal). This is a real measurement for that sitting, not a validated accuracy claim.
5. Participant can continue, recalibrate or switch to manual.

Limitations: estimates are in window coordinates. Moving the head a lot, or resizing/moving the window after calibration, reduces accuracy. The app shows a notice if the window size changes. Use full screen and recalibrate per participant.

## 9. Artwork region configuration

`src/data/regions.ts`. Each region has `id`, `title`, `shapes` (polygons), `priority`, `interpretation`, `source`, `related`.

- Polygons are typed in **pixels of the 690 × 1200 source image** and converted to 0..1 by `px()`, so they stay aligned at any screen size.
- Where shapes overlap, the higher `priority` wins (e.g. jewellery over sari).
- To check alignment: open `?researcher` → Researcher → "Show region outlines and dwell candidate".
- If you swap in a higher-resolution image with the same framing, update `naturalWidth`/`naturalHeight` in `src/data/artwork.ts`; the `px()` values must then be in the new pixel size (or scale them).
- Webcam gaze is coarse. Small regions such as jewellery will rarely be reached by gaze; they remain available by hand.

## 10. Interpretation content editing

Each region in `src/data/regions.ts` has three separate layers, shown under their own labels:

| Field | Panel label | Rule |
|---|---|---|
| `content.observation` | What you can see | Only what is visible in the painting |
| `content.interpretation` | One possible reading (+ "This is an interpretation. You may see it differently.") | Subjective readings. Never phrased as fact. |
| `content.context` | Context (+ "Source: …" under each item) | Verified historical context. Every item needs a `source`. |

One string per paragraph. An empty array hides that layer. Unit tests fail if a context item has no source. The researcher panel counts regions still holding `[NEEDS INPUT]`. Fill `docs/CONTENT_TEMPLATE.md` and send it back to have it transferred.

Reflection question: `REFLECTION_QUESTION` in `src/data/artwork.ts` (currently the researcher's proposed question; check against the deck).

## 11. Audio implementation

Browser `SpeechSynthesis`. Panel and narration are built from the same blocks (`src/services/panelContent.ts`): title, layer labels, the interpretation note, paragraphs and source lines, in display order. Interface labels such as "Opened by your gaze" are not read. Listen / Pause / Resume / Replay / Stop. Never autoplays. Text is split into sentences (some browsers cut off long utterances). Prefers an English (India), then UK, then US voice; available voices vary by browser and OS. "Playing" is shown only after speech actually starts; if nothing starts within 4 s, an error is shown and the text remains. While narration plays, gaze cannot change the detail. Selecting a different detail by hand stops narration.

## 12. Recommendation rules

`src/services/recommendationEngine.ts`, deterministic:
1. Nothing explored → first region in `DEFAULT_ORDER` ("Start with").
2. Else the first unexplored region in the current region's `related` list.
3. Else the first unexplored region in `DEFAULT_ORDER`.
4. All explored → completion message.
The current region is never suggested. A suggestion opens only when clicked.

## 13. Research logging

Open the app with `?researcher` to get a **Researcher** button (hidden from normal visitors).

| Event type | Data |
|---|---|
| session_start / session_end | viewport size, user agent / end reason |
| camera_permission | requested, ready, denied, not-found, error |
| tracking_init | started, ready, failed, stopped |
| calibration | started, completed (validation error px and %, samples), failed (reason), cancelled |
| region_selected_gaze | regionId, dwellMs |
| region_selected_manual | regionId, method (pointer / list / keyboard), repeat |
| recommendation_impression | regionId (or complete) |
| recommendation_selected | regionId |
| audio | listen, started, pause, resume, replay, stop, ended, error + regionId |
| gaze_lock | locked true/false, regionId |
| tracking_error | face_not_visible, tracking_restored, camera_stopped, engine_error |
| reflection | completed true/false |

Every event has `sessionId`, `seq`, ISO `time` and `elapsedMs`.

Researcher panel: dwell threshold, reading hold and cooldown sliders; debug outlines and gaze point (turn off before testing); export this session or all sessions as JSON or CSV; delete stored sessions.

## 14. Data storage and privacy

- Camera video is processed in the browser and never recorded or uploaded. The hidden video element and camera tracks are released when the participant finishes or switches to manual.
- Logs are kept in this browser's `localStorage` (`look-closer:sessions:v1`). Not stored: video, images, landmarks, feature vectors, gaze coordinates, confidence values.
- The optional reflection text is stored locally with the session and included in exports.
- If storage is blocked (private window), events are kept in memory for that page only and the researcher panel says so.
- Clearing: Researcher → Delete stored sessions, or clear site data in the browser.
- Exports are downloaded to the researcher's device. Keep them out of the repository (`.gitignore` excludes `*.look-closer-export.*`).
- Use one testing laptop. Logs do not travel between devices.

## 15. GitHub setup (private)

```bash
git init            # already done in the delivered folder
git add -A
git commit -m "ArtSee prototype 1"
gh repo create look-closer --private --source=. --push
# or create a PRIVATE repo on github.com, then:
git remote add origin git@github.com:<you>/look-closer.git
git push -u origin main
```

Check on GitHub that the repository shows **Private**. A private repository does **not** make the deployed site private (§17).

## 16. Vercel deployment

1. vercel.com → Add New → Project → import the private GitHub repo.
2. Framework: Vite (detected; `vercel.json` sets `npm run build` and `dist`).
3. Deploy. The build downloads the model file during `prebuild`.
4. `vercel.json` adds `X-Robots-Tag: noindex`, `Permissions-Policy: camera=(self)`, and `public/robots.txt` disallows crawlers. These are supplementary only. They do **not** restrict access.

## 17. Deployment protection (required before sharing any link)

1. Vercel → Project → Settings → **Deployment Protection**.
2. Turn on **Vercel Authentication**.
3. Read the scope options your plan offers. The default "Standard Protection" may not cover your **production** domain. Choose the option that covers **all deployments, including production**. If your plan does not offer it, either do not assign a production domain and share only protected deployment URLs, or use a plan/add-on with Password Protection.
4. **Grant access:** Project → Settings → Members (Team), or invite participants' testing device accounts. Simplest for lab testing: you log in to Vercel on the testing laptop yourself.
5. **Revoke access:** remove the member, or rotate any shareable/bypass links you created.
6. **Test the unauthorised path:** open the production URL **and** a preview URL in a private/incognito window where you are not logged in to Vercel. You must see a Vercel login page, not the app. Do not treat the site as protected until this check passes.

## 18. Known limitations

- **Interpretation content is placeholder text.**
- Webcam gaze estimation is approximate. Expect errors of several centimetres on screen depending on lighting, glasses, head movement, camera quality and distance. It is not medical- or laboratory-grade eye tracking.
- The calibration model assumes the head stays roughly where it was during calibration.
- Dwell 1.8 s, reading hold 4 s, cooldown 1.5 s, smoothing and margins are starting values, not validated.
- Only one face is tracked. Others in view may confuse it.
- Speech voices differ across browsers. Some have none.
- Not tested on Safari, Firefox, tablets or phones with a camera.
- Built and checked in an environment without npm registry or Google model access: the real MediaPipe model has **not yet been run** with this code (§19).

## 19. Testing procedures

### Automated (run on 14 Oct 2026 in the build environment)

| Check | Result |
|---|---|
| TypeScript strict type-check of `src/` and `tests/` (TS 6.0, React 19 types; MediaPipe types from a local shim based on MediaPipe source) | Passed |
| Unit tests (`npm test`): mapping, polygons, hysteresis, dwell, regression, feature extraction, recommendations, calibration with simulated input, calibration failure, export contents, content layers, narration = panel text, sources present | 16/16 passed |
| Headless Chromium end-to-end (`tests/e2e/run-e2e.mjs`) on an esbuild bundle where MediaPipe is replaced by a **simulated face** that looks at targets | 52/52 passed |

The end-to-end run covered: no camera request before user action; exact artwork at correct aspect ratio; layout split; manual click and keyboard selection; Explore next; completion state; summary; denied and unsupported camera messages; calibration with measured error; gaze dwell trigger (≥1.5 s); reading hold; Gaze Lock; manual selection during gaze mode; rapid switching not triggering; tracking-lost state retaining the last interpretation; recovery; distinct log event types; export without coordinates; camera tracks and hidden video released after Finish; no horizontal scroll at 390 px; mapping after resize; narration text identical to the panel text.

**What this does not prove:** that MediaPipe loads and produces landmarks with this code, or how accurate gaze is with a real webcam. The `npm run build` (Vite) path was also not run here.

### Manual tests you must do (in order)

1. `npm install && npm run dev` → no errors; console shows the model download and SHA-256.
2. Begin → Enable camera → browser prompt appears only now. Allow.
3. "Looking for your face" → "Your face is visible". Cover the camera: "Face not detected yet".
4. Calibrate in full screen. Note the reported error. Recalibrate once to see consistency.
5. In `?researcher`, turn on outlines + gaze point. Look at each region; check the dot follows roughly and the candidate label matches. Turn both off.
6. Hold gaze on the Hamsa ~2 s → panel opens "Opened by your gaze".
7. Listen / Pause / Resume / Replay / Stop; confirm gaze cannot change the detail while speaking.
8. Lock, look elsewhere → no change. Unlock.
9. Look away from the screen → pill says paused; panel keeps the last detail.
10. Finish → camera light goes off. Reflection → Finish.
11. Researcher → export CSV and JSON; open them and check events.
12. Repeat with the camera blocked in site settings → manual path works.
13. DevTools → Network during a session: no requests to other domains.
14. `npm run build && npm run preview` → repeat 2–6.
15. After deploying: protection check in §17.

### Re-running the offline e2e harness
See `tests/e2e/README.md`.

## 20. Third-party licences

See `LICENSES.md`.

## Gaze marker and diagnostics (added 15 Oct 2026)

- In gaze mode a marker shows where the estimate falls on screen. Its ring fills as dwell builds; it dims while gaze cannot change the detail (reading hold, narration, Gaze Lock). Researcher mode can turn it off. No coordinates are logged.
- Researcher mode shows live tracking: frames per second, % of frames with a usable face, % of estimates on screen. The calibration result also reports how often the face was found.
- Changes made after the first live test showed "face not visible": the camera video used for tracking is now full size behind the app (browsers can stop updating tiny or transparent videos), frames are read with `requestVideoFrameCallback`, the blink filter is less strict, and tracking is reported lost only after 1.5 s.

## Changes on 16 Oct 2026 (after first live test)

- The painting is labelled as the **eye tracking area**, is outlined while gaze is on it, and the gaze marker appears only over the painting.
- Gaze keeps updating the detail as the visitor looks around, including while audio plays. Only Gaze Lock and the 4 s reading hold stop it.
- **Read aloud** toggle in the panel (off by default, the participant turns it on). When on, every newly opened detail is read automatically, exactly as shown.
- Narration prefers Indian English (en-IN) voices and natural-sounding neural voices. The best voices are in **Microsoft Edge** ("Microsoft Neerja Online (Natural)" and "Microsoft Prabhat Online (Natural)", English (India)). Researcher mode has a voice picker with a Test button. Voice quality depends on the browser and operating system; the app cannot add voices the browser does not have.

## Redesign on 18 Nov 2026

- Quiet gallery theme: near-black background, off-white text, white as the only highlight colour.
- The painting fills the full screen height. Calibration starts full screen, so the window size stays the same afterwards.
- One text column: artwork title, tracking status, the detail (title, What you can see, One possible reading, Context with source), a single "Next" suggestion and a collapsed "All details" list.
- Two main controls: **Read aloud** (reads each detail as it opens) and **Lock gaze** (keeps the current detail). Pause/Resume and Replay appear only while reading. Shortcuts: R, L, Space.
- The detail being looked at is outlined and the rest of the painting dims slightly as attention builds; the open detail keeps a faint outline. Mouse hover does the same in manual mode.
- Recalibrate, Finish (and Researcher in researcher mode) are small text links.

## Your own voice, in English and Hindi (18 Nov 2026)

- **Language switch** (English / हिंदी) at the top of the text column changes the detail text, labels and narration together. Hindi text is a draft translation of the English draft and needs review by a fluent reader. Sources stay in their original form.
- **Your recordings play first.** Put one clip per detail in `public/audio/en/` and `public/audio/hi/`, named by detail id: `face`, `gesture`, `jewellery`, `sari`, `hamsa`, `architecture`, `garden` (`.mp3`, `.m4a` or `.wav`). Example: `public/audio/hi/hamsa.m4a`.
- **The exact words** for each clip are in `docs/RECORDING_SCRIPT.md` (and `docs/recording-script.html`). They are generated from the app's own text with `npm run recording-script`, so a recording made from the script matches the screen. If you change the text later, re-run it and re-record that clip.
- If a recording is missing or fails, the browser voice for that language reads the same text (Edge: Swara or Madhur for Hindi; Chrome: Google हिन्दी).
- Researcher mode shows how many recordings were found in each language and lets you pick and test the fallback voices.
