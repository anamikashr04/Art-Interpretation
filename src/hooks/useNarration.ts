import { useCallback, useEffect, useRef, useState } from 'react';
import { narrationText } from '../services/panelContent';
import type { Lang, Region, SpeechState } from '../types';
import { useSpeechSynthesis } from './useSpeechSynthesis';
import { assetUrl } from '../assetUrl';

/**
 * Narration in the researcher's own recorded voice, with the browser voice
 * as a fallback.
 *
 * For each detail and language the app looks for a recording at
 *   /audio/<lang>/<regionId>.mp3   (or .m4a, .wav)
 * If one exists it is played; otherwise (or if it fails to play) the browser
 * reads the same on-screen text with a voice for that language.
 */

const EXTENSIONS = ['mp3', 'm4a', 'wav'];

export type NarrationSource = 'recording' | 'voice';

export async function findRecording(lang: Lang, regionId: string): Promise<string | null> {
  for (const ext of EXTENSIONS) {
    const url = assetUrl(`audio/${lang}/${regionId}.${ext}`);
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      const type = res.headers.get('content-type') ?? '';
      // Dev servers answer missing files with index.html, so check the type.
      if (res.ok && !type.includes('text/html')) return url;
    } catch {
      /* not available */
    }
  }
  return null;
}

export function useNarration(onEvent?: (action: string, detail?: string) => void) {
  const speech = useSpeechSynthesis(onEvent);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cache = useRef(new Map<string, string | null>());
  const runId = useRef(0);
  const [source, setSource] = useState<NarrationSource | null>(null);
  const [clipState, setClipState] = useState<SpeechState>('idle');
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const stopClip = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.onplaying = a.onpause = a.onended = a.onerror = null;
      a.pause();
      a.removeAttribute('src');
      a.load();
    }
    audioRef.current = null;
    setClipState('idle');
  }, []);

  const lookup = useCallback(async (lang: Lang, regionId: string) => {
    const key = `${lang}/${regionId}`;
    if (!cache.current.has(key)) cache.current.set(key, await findRecording(lang, regionId));
    return cache.current.get(key) ?? null;
  }, []);

  const play = useCallback(
    async (region: Region, lang: Lang, action: 'listen' | 'replay' | 'auto' = 'listen') => {
      const id = ++runId.current;
      speech.stop(true);
      stopClip();
      const url = await lookup(lang, region.id);
      if (id !== runId.current) return;

      const fallback = () => {
        if (id !== runId.current) return;
        stopClip();
        setSource('voice');
        speech.speak(narrationText(region, lang), action, lang);
      };

      if (!url) {
        fallback();
        return;
      }

      setSource('recording');
      setClipState('starting');
      onEventRef.current?.(action, `recording:${lang}`);
      const a = new Audio(url);
      audioRef.current = a;
      a.onplaying = () => {
        if (id !== runId.current) return;
        setClipState('speaking');
        onEventRef.current?.('started', `recording:${lang}`);
      };
      a.onpause = () => {
        if (id !== runId.current || a.ended) return;
        setClipState('paused');
      };
      a.onended = () => {
        if (id !== runId.current) return;
        setClipState('idle');
        onEventRef.current?.('ended', `recording:${lang}`);
      };
      a.onerror = () => {
        onEventRef.current?.('error', `recording failed, using browser voice:${lang}`);
        fallback();
      };
      a.play().catch(() => fallback());
    },
    [lookup, speech, stopClip],
  );

  const stop = useCallback(
    (silent = false) => {
      runId.current++;
      if (audioRef.current) {
        if (!silent) onEventRef.current?.('stop');
        stopClip();
      }
      speech.stop(silent);
    },
    [speech, stopClip],
  );

  const pause = useCallback(() => {
    if (source === 'recording' && audioRef.current) {
      audioRef.current.pause();
      onEventRef.current?.('pause');
    } else speech.pause();
  }, [source, speech]);

  const resume = useCallback(() => {
    if (source === 'recording' && audioRef.current) {
      audioRef.current.play().catch(() => undefined);
      onEventRef.current?.('resume');
    } else speech.resume();
  }, [source, speech]);

  useEffect(() => () => stopClip(), [stopClip]);

  const state: SpeechState = source === 'recording' ? clipState : speech.state;
  // With recordings available, audio works even where the browser has no voices.
  const shownState: SpeechState = state === 'unsupported' ? 'idle' : state;

  return { state: shownState, error: speech.error, source, play, stop, pause, resume, voiceSupported: speech.supported };
}
