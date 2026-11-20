// Generates the narration recording script from the app's own text, so each
// recording matches the on-screen text exactly. Run: npx tsx scripts/make-recording-script.ts
import fs from 'node:fs';
import { DEFAULT_ORDER, REGION_BY_ID } from '../src/data/regions.ts';
import { narrationText } from '../src/services/panelContent.ts';
import { localizeRegion } from '../src/i18n.ts';
import type { Lang } from '../src/types/index.ts';

const langs: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'hi', name: 'हिंदी (Hindi)' },
];

let md = '# LOOK CLOSER · Narration recording script\n\n';
md += 'Record each clip in your own voice. Read the lines in order, with a short pause between lines.\n\n';
md += 'Save each clip with the exact file name shown (mp3 or m4a) and put it in `public/audio/en/` or `public/audio/hi/`.\n\n';
let html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Recording Script</title>
<style>
:root{--bg:#fff;--ink:#111;--muted:#666;--line:#ddd;--accent:#e69138}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#121212;--ink:#eee;--muted:#999;--line:#333}}
body{margin:0;background:var(--bg);color:var(--ink);font:18px/1.6 Arial,'Noto Sans Devanagari',sans-serif}
main{max-width:760px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:26px;margin:0 0 6px} h2{font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);margin:36px 0 8px}
.clip{border-top:1px solid var(--line);padding:18px 0}
.file{font:600 14px ui-monospace,Menlo,monospace;color:var(--muted)}
.clip h3{margin:4px 0 10px;font-size:22px}
.clip p{margin:0 0 10px}
.label{color:var(--muted);font-size:15px;text-transform:uppercase;letter-spacing:.05em}
.tip{color:var(--muted);font-size:15px}
</style></head><body><main><h1>Narration recording script</h1>
<p class="tip">Record each clip in your own voice: read the title first, then each line in order with a short pause between lines. Save each clip with the file name shown (.mp3 or .m4a both work). 14 clips in total: 7 in English, 7 in Hindi.</p>`;

for (const { id: lang, name } of langs) {
  md += `## ${name}\n\n`;
  html += `<h2>${name}</h2>`;
  DEFAULT_ORDER.forEach((rid, i) => {
    const region = localizeRegion(REGION_BY_ID[rid], lang);
    const file = `audio/${lang}/${rid}.mp3`;
    const lines = narrationText(REGION_BY_ID[rid], lang);
    md += `### ${i + 1}. ${region.title}\nFile: \`public/${file}\`\n\n` + lines.map((l) => `> ${l}`).join('\n>\n') + '\n\n';
    html += `<section class="clip"><div class="file">${lang.toUpperCase()} ${i + 1} · public/${file}</div><h3>${region.title}</h3>` +
      lines.slice(1).map((l) => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('') + '</section>';
  });
}
html += '</main></body></html>';
fs.writeFileSync('docs/RECORDING_SCRIPT.md', md);
fs.writeFileSync('docs/recording-script.html', html);
console.log('ok');
