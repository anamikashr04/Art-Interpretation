import { useCallback, useEffect, useRef, useState } from 'react';
import type { SpeechState } from '../types';

/**
 * Narration using the browser's SpeechSynthesis API.
 * Reads exactly the text it is given (the visible interpretation).
 * State changes only follow real speech events, so the UI never claims
 * audio is playing before speech has actually started.
 *
 * Text is split into sentences because some browsers stop long utterances.
 */

const START_TIMEOUT_MS = 4000;

function splitSentences(paragraphs: string[]): string[] {
  return paragraphs
    .flatMap((p) => p.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [p])
    .map((s) => s.trim())
    .filter(Boolean);
}

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const english = voices.filter((v) => v.lang?.toLowerCase().startsWith('en'));
  const prefer = ['en-in', 'en-gb', 'en-us'];
  for (const lang of prefer) {
    const local = english.find((v) => v.lang.toLowerCase() === lang && v.localService);
    if (local) return local;
    const any = english.find((v) => v.lang.toLowerCase() === lang);
    if (any) return any;
  }
  return english[0] ?? null;
}

export function useSpeechSynthesis(onEvent?: (action: string, detail?: string) => void) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const [state, setState] = useState<SpeechState>(supported ? 'idle' : 'unsupported');
  const [error, setError] = useState<string | null>(null);
  const runId = useRef(0);
  const startTimer = useRef<number | undefined>(undefined);
  const lastText = useRef<string[]>([]);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const clearTimer = () => {
    if (startTimer.current) window.clearTimeout(startTimer.current);
    startTimer.current = undefined;
  };

  const stop = useCallback(
    (silent = false) => {
      if (!supported) return;
      runId.current++;
      clearTimer();
      window.speechSynthesis.cancel();
      setState((s) => {
        if (!silent && (s === 'speaking' || s === 'paused' || s === 'starting')) onEventRef.current?.('stop');
        return s === 'unsupported' ? s : 'idle';
      });
    },
    [supported],
  );

  const speak = useCallback(
    (paragraphs: string[], action: 'listen' | 'replay' = 'listen') => {
      if (!supported) return;
      runId.current++;
      const id = runId.current;
      clearTimer();
      window.speechSynthesis.cancel();
      setError(null);
      lastText.current = paragraphs;
      const sentences = splitSentences(paragraphs);
      if (sentences.length === 0) return;
      setState('starting');
      onEventRef.current?.(action);
      const voice = pickVoice();
      let started = false;

      sentences.forEach((text, i) => {
        const u = new SpeechSynthesisUtterance(text);
        if (voice) {
          u.voice = voice;
          u.lang = voice.lang;
        } else {
          u.lang = 'en-IN';
        }
        u.rate = 0.95;
        u.onstart = () => {
          if (id !== runId.current) return;
          if (!started) {
            started = true;
            clearTimer();
            onEventRef.current?.('started');
          }
          setState((s) => (s === 'paused' ? s : 'speaking'));
        };
        u.onpause = () => id === runId.current && setState('paused');
        u.onresume = () => id === runId.current && setState('speaking');
        u.onerror = (ev) => {
          if (id !== runId.current) return;
          // 'interrupted' and 'canceled' happen on normal stop/replay.
          if (ev.error === 'interrupted' || ev.error === 'canceled') return;
          runId.current++;
          clearTimer();
          setState('error');
          setError('Audio could not be played. The text is still available on screen.');
          onEventRef.current?.('error', ev.error);
        };
        if (i === sentences.length - 1) {
          u.onend = () => {
            if (id !== runId.current) return;
            setState('idle');
            onEventRef.current?.('ended');
          };
        }
        window.speechSynthesis.speak(u);
      });

      startTimer.current = window.setTimeout(() => {
        if (id !== runId.current || started) return;
        runId.current++;
        window.speechSynthesis.cancel();
        setState('error');
        setError('Audio did not start. The text is still available on screen.');
        onEventRef.current?.('error', 'start-timeout');
      }, START_TIMEOUT_MS);
    },
    [supported],
  );

  const pause = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.pause();
    onEventRef.current?.('pause');
    // Some engines do not fire 'pause' events. Confirm from the API state.
    window.setTimeout(() => {
      if (window.speechSynthesis.paused) setState((s) => (s === 'speaking' ? 'paused' : s));
    }, 250);
  }, [supported]);

  const resume = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.resume();
    onEventRef.current?.('resume');
    window.setTimeout(() => {
      if (!window.speechSynthesis.paused && window.speechSynthesis.speaking) setState((s) => (s === 'paused' ? 'speaking' : s));
    }, 250);
  }, [supported]);

  // Voices load asynchronously in some browsers.
  useEffect(() => {
    if (!supported) return;
    const handler = () => undefined;
    window.speechSynthesis.addEventListener?.('voiceschanged', handler);
    window.speechSynthesis.getVoices();
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', handler);
  }, [supported]);

  // Never leave speech running after unmount.
  useEffect(
    () => () => {
      runId.current++;
      clearTimer();
      if (supported) window.speechSynthesis.cancel();
    },
    [supported],
  );

  return { supported, state, error, speak, pause, resume, stop };
}
