import { useEffect, useState } from 'react';
import { DEFAULT_ORDER } from '../data/regions';
import { findRecording } from '../hooks/useNarration';
import { rankedVoices, voiceStorageKey } from '../hooks/useSpeechSynthesis';
import type { Lang } from '../types';

const SAMPLE: Record<Lang, string> = {
  en: 'Damayanti tilts her head and rests her cheek against her fingers.',
  hi: 'दमयंती अपना सिर झुकाए हुए हैं और अपना गाल उँगलियों पर टिकाए हुए हैं।',
};
const NAME: Record<Lang, string> = { en: 'English', hi: 'Hindi' };
const HINT: Record<Lang, string> = {
  en: 'Microsoft Edge offers natural Indian English voices (Neerja, Prabhat).',
  hi: 'Microsoft Edge offers natural Hindi voices (Swara, Madhur). Chrome offers Google हिन्दी.',
};

/** Browser voice used when no recording exists for a detail. */
function VoicePicker({ lang, open }: { lang: Lang; open: boolean }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [name, setName] = useState<string>(() => {
    try {
      return localStorage.getItem(voiceStorageKey(lang)) ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (!open || !('speechSynthesis' in window)) return;
    const load = () => setVoices(rankedVoices(lang));
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', load);
  }, [open, lang]);

  const choose = (n: string) => {
    setName(n);
    try {
      if (n) localStorage.setItem(voiceStorageKey(lang), n);
      else localStorage.removeItem(voiceStorageKey(lang));
    } catch {
      /* ignore */
    }
  };

  const test = () => {
    const v = voices.find((x) => x.name === name) ?? voices[0];
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(SAMPLE[lang]);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    }
    window.speechSynthesis.speak(u);
  };

  const indian = voices.filter((v) => v.lang.toLowerCase().replace('_', '-') === (lang === 'hi' ? 'hi-in' : 'en-in')).length;
  return (
    <>
      <div className="row">
        <label htmlFor={`voice-${lang}`}>{NAME[lang]} voice</label>
        <select id={`voice-${lang}`} value={name} onChange={(e) => choose(e.target.value)} style={{ maxWidth: 400, font: 'inherit', padding: '4px 6px' }}>
          <option value="">Automatic (best available)</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name} ({v.lang})
            </option>
          ))}
        </select>
        <button className="btn btn-small" onClick={test}>
          Test
        </button>
      </div>
      <p className="field-hint" style={{ marginTop: 4 }}>
        {indian ? `${indian} ${NAME[lang]} (India) voice(s) in this browser.` : `No ${NAME[lang]} (India) voice in this browser. ${HINT[lang]}`}
      </p>
    </>
  );
}

/** Shows which of the researcher's own recordings were found. */
function RecordingStatus({ open }: { open: boolean }) {
  const [found, setFound] = useState<Record<Lang, string[]> | null>(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    (async () => {
      const out: Record<Lang, string[]> = { en: [], hi: [] };
      for (const lang of ['en', 'hi'] as Lang[]) {
        for (const id of DEFAULT_ORDER) if (await findRecording(lang, id)) out[lang].push(id);
      }
      if (alive) setFound(out);
    })();
    return () => {
      alive = false;
    };
  }, [open]);
  if (!found) return <p className="field-hint">Checking recordings…</p>;
  return (
    <dl>
      {(['en', 'hi'] as Lang[]).map((lang) => (
        <div key={lang} style={{ display: 'contents' }}>
          <dt>{NAME[lang]} recordings</dt>
          <dd>
            {found[lang].length} of {DEFAULT_ORDER.length}
            {found[lang].length < DEFAULT_ORDER.length && ` · missing: ${DEFAULT_ORDER.filter((id) => !found[lang].includes(id)).join(', ')}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function VoiceSettings({ open }: { open: boolean }) {
  return (
    <>
      <h3>Narration</h3>
      <p className="field-hint" style={{ marginTop: 6 }}>
        Your own recordings play first (public/audio/en or hi, named by detail id). A browser voice reads the text when a recording is missing.
      </p>
      <RecordingStatus open={open} />
      <VoicePicker lang="en" open={open} />
      <VoicePicker lang="hi" open={open} />
    </>
  );
}
