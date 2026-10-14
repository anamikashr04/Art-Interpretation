// Prepares the gaze engine's runtime files so the app can serve them from
// its own origin (no third-party requests at runtime).
//
// 1. Copies the MediaPipe Tasks Vision WASM files from node_modules into
//    public/mediapipe/wasm.
// 2. Downloads the Face Landmarker model (if not already present) from the
//    URL used in Google's official MediaPipe samples into
//    public/mediapipe/face_landmarker.task.
//
// Runs automatically before `npm run dev` and `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'mediapipe');
const wasmOut = path.join(outDir, 'wasm');
const modelOut = path.join(outDir, 'face_landmarker.task');

export const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

function findWasmDir() {
  const candidates = [];
  try {
    candidates.push(path.dirname(require.resolve('@mediapipe/tasks-vision/vision_wasm_internal.js')));
  } catch {
    /* subpath not exported or not installed; fall back to known folders */
  }
  const pkgDir = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision');
  candidates.push(pkgDir, path.join(pkgDir, 'wasm'));
  return candidates.find((d) => fs.existsSync(path.join(d, 'vision_wasm_internal.js')));
}

function copyWasm() {
  const srcDir = findWasmDir();
  if (!srcDir) {
    console.error('[setup-assets] Could not find @mediapipe/tasks-vision WASM files. Run `npm install` first.');
    process.exit(1);
  }
  fs.mkdirSync(wasmOut, { recursive: true });
  const files = fs.readdirSync(srcDir).filter((f) => f.startsWith('vision_wasm'));
  if (files.length === 0) {
    console.error(`[setup-assets] No vision_wasm* files found in ${srcDir}`);
    process.exit(1);
  }
  for (const f of files) fs.copyFileSync(path.join(srcDir, f), path.join(wasmOut, f));
  console.log(`[setup-assets] Copied ${files.length} WASM files to public/mediapipe/wasm`);
}

async function downloadModel() {
  if (fs.existsSync(modelOut) && fs.statSync(modelOut).size > 1_000_000) {
    console.log('[setup-assets] Model already present: public/mediapipe/face_landmarker.task');
    return;
  }
  console.log(`[setup-assets] Downloading Face Landmarker model from ${MODEL_URL}`);
  const res = await fetch(MODEL_URL);
  if (!res.ok) {
    console.error(`[setup-assets] Model download failed: HTTP ${res.status}.`);
    console.error('Download it manually from the URL above and save it as public/mediapipe/face_landmarker.task');
    process.exit(1);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1_000_000) {
    console.error(`[setup-assets] Downloaded model looks too small (${buf.length} bytes). Aborting.`);
    process.exit(1);
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(modelOut, buf);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  console.log(`[setup-assets] Saved model (${(buf.length / 1e6).toFixed(1)} MB, sha256 ${sha})`);
}

copyWasm();
await downloadModel();
