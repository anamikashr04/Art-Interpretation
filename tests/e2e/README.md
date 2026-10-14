# Offline end-to-end harness (simulated face)

`mediapipeStub.ts` replaces `@mediapipe/tasks-vision` with a synthetic face (`../simulatedFace.ts`) that looks at the calibration dot, or at `window.__SIM__.target` afterwards. It tests everything after the landmarker: calibration, regression, smoothing, mapping, dwell, panel, logging and clean-up. **It does not test MediaPipe or real accuracy**, and it is never used by `vite build`.

It was used because the build environment could not reach npm or Google's model server.

```bash
# 1. Bundle with esbuild, swapping in the stub (font CSS stubbed too)
npx esbuild src/main.tsx --bundle --format=esm --outdir=e2e-dist \
  --alias:@mediapipe/tasks-vision=./tests/e2e/mediapipeStub.ts --jsx=automatic --loader:.css=css \
  --define:process.env.NODE_ENV='"production"'
cp -r public/* e2e-dist/
# 2. Placeholder runtime files so the engine's file check passes
mkdir -p e2e-dist/mediapipe/wasm && head -c 2000000 /dev/urandom > e2e-dist/mediapipe/face_landmarker.task
echo "// stub" > e2e-dist/mediapipe/wasm/vision_wasm_internal.js
# 3. index.html pointing at main.js / main.css, then serve and run
python3 -m http.server 4173 -d e2e-dist &
npm i -D playwright && node tests/e2e/run-e2e.mjs http://127.0.0.1:4173 ./e2e-shots
```
