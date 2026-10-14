# LOOK CLOSER · Prototype 1 · Implementation specification

Written before and during the build, from the materials supplied on 14 Oct 2026.

## Sources actually supplied

| File | What it contains | Used for |
|---|---|---|
| Build specification (text) | Requirements for LOOK CLOSER | Everything below |
| Artwork image (690 × 1200 PNG) | Hamse Damayanti, Raja Ravi Varma, 1899 | Displayed unchanged; regions traced on it |
| `FUTURE_OF_MUSEUMS_IDEAS_1_1.pdf` (102 pp.) | Earlier ideation deck: Munch, Kandinsky, Salar Jung children's research, kiosk references | Background only. **No LOOK CLOSER or Hamse Damayanti content.** |
| `Anamika_Shrivastava_Summer_Internship_TCS_Research_6.pdf` (54 pp.) | TCS report: Adaptive Museum Companion (Krishna Lifting Govardhan), service design, technical overview, service failure table | Screen flow, technical approach (MediaPipe + 9-point calibration + polygon AOIs + fixation), failure/recovery list |
| `Museum_Experience_Study_Questionnaire_3.pdf` | Interview and observation questionnaire | Not used in the app |

**The LOOK CLOSER PowerPoint named in the brief was not among the files.**

## 1. Participant journey (implemented)

Welcome → camera explanation (Enable camera / Continue without camera) → face check → calibration (9 targets + 4 accuracy-check targets) → calibration result → painting + interpretation panel → Finish → exploration summary + optional reflection → thank-you screen.

Based on the report's proposed-solution screens (Begin → Calibration → painting with side panel → "Your Museum Journey"). The report's analytics dashboard, heatmap, archetype profile and "Ask" chat are **not** built: the brief forbids scores, archetypes and chat interfaces.

## 2. Screens and states

| Screen | Content |
|---|---|
| Welcome | Title, artwork line, one-sentence purpose, Begin |
| Camera | Brief's suggested text, privacy line, status lines that separate camera status from tracking status, preview for positioning (plain mirrored video, no landmarks) |
| Calibration | Instructions, optional full screen, moving dot, progress text, Esc to cancel; result with measured error; failure with retry / manual |
| Experience | Header (title, artist, year, tracking status, Recalibrate or Turn on eye tracking, Finish); painting left (68%); panel right (32%) |
| Summary | Details actually opened, in first-opened order, with how each was opened; optional reflection |
| End | Thank you; start new session |

Tracking states (typed, `TrackingState`): camera-not-requested, camera-permission-pending, camera-denied, camera-unavailable, tracking-initialising, tracking-failed, calibration-required, calibration-in-progress, tracking-active, tracking-temporarily-unavailable, manual-mode, tracking-stopped.

## 3. Content per screen

All interpretation text is **[NEEDS INPUT]**. Region titles are the brief's candidate list, merged where details are too small to target with a webcam:

| id | Title | Merged from brief |
|---|---|---|
| face | Damayanti's face | face + gaze |
| gesture | Her hand and gesture | hand / gesture |
| jewellery | Jewellery | necklace + anklet (bangles fall inside `gesture`) |
| sari | The sari | sari and its detailing |
| hamsa | The Hamsa | body + head and beak |
| architecture | Column and pedestal | architecture and carved details |
| garden | Garden and pond | foliage, water |

"Relationship between Damayanti and the Hamsa" and "overall composition" are not regions: they are not places on the canvas. They can become interpretation text inside a region once content exists.

Each region's content is split into observation, interpretation and verified context (with source), per the researcher's instruction of 14 Oct 2026.

## 4. Gaze interaction

Observe → estimate gaze → stable attention (dwell 1800 ms, gap tolerance 300 ms, hysteresis margin 4% of artwork width, cooldown 1500 ms) → panel updates → read / listen → explore further. After an interpretation opens, gaze cannot replace it for a 4 s reading hold, while narration plays, or while Gaze Lock is on. All three values are starting parameters, editable in researcher mode, not validated thresholds.

## 5. Audio

Browser SpeechSynthesis reads the panel title and the interpretation paragraphs exactly. Listen / Pause / Resume / Replay / Stop. Never autoplays. "Playing" appears only after the browser's `start` event; if speech does not start within 4 s the UI says so.

## 6. Recommendations

"Start with" / "Explore next": one deterministic suggestion. Order: region's `related` list (empty until content exists), then `DEFAULT_ORDER` (a reading order, not a claim about meaning). Never the current or an already-explored region. Completion message when all are explored. Opens only on click. Impressions and selections are logged as separate event types.

## 7. Accessibility and fallback

Manual selection by click/touch on the painting, or keyboard via the "All details" list, available at all times and in both modes. Focus moves to the new heading after explicit selections. Visible focus rings, semantic landmarks, `aria-live` status, reduced-motion support, text never depends on colour alone ("Viewed" tag, pill text). No time limits.

## 8. Research logging

Local only (localStorage). Event types: session_start, session_end, camera_permission, tracking_init, calibration, region_selected_gaze (with dwellMs), region_selected_manual (with method), recommendation_impression, recommendation_selected, audio, gaze_lock, tracking_error, reflection. Export JSON / CSV from researcher mode (`?researcher`). No video, images, landmarks, feature vectors, gaze coordinates or confidence values are stored.

## 9. Unresolved items / contradictions

1. **LOOK CLOSER deck missing.** Screens follow the TCS report; interpretation text, region list and recommendation links need the deck. [NEEDS INPUT]
2. The report says interaction is "Gaze-Based (No Mouse/Touch)". The brief requires a full manual alternative. The brief wins.
3. The report lists heatmaps, scanpaths and archetypes. The brief forbids scoring, ranking and archetypes. Not built.
4. The report's Krishna prototype has About / Story / Symbolism tabs. Not built until content for Hamse Damayanti exists. The data model can add sections later.
5. Reflection question set to the researcher's proposal (14 Oct): "What do you think connects Damayanti and the Hamsa?" To be checked against the deck; any difference will be flagged before replacing.
6. The supplied image is 690 × 1200 px. A higher-resolution scan would look better on large screens.
7. The researcher has noted that a stylised poster illustration exists and is **not** the original painting. The current stimulus image is the file attached on 14 Oct; it will be replaced, unchanged, by the exact file and source information the researcher supplies. Image licence: not assumed. [NEEDS INPUT]
