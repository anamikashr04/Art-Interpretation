import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../types';

interface Props {
  stream: MediaStream | null;
  facePresent: boolean;
  lang: Lang;
}

const T = {
  en: { hide: 'Hide camera preview', show: 'Show camera preview', lost: 'Face not visible', label: 'Your camera' },
  hi: { hide: 'कैमरा प्रीव्यू छिपाएँ', show: 'कैमरा प्रीव्यू दिखाएँ', lost: 'चेहरा नहीं दिख रहा', label: 'आपका कैमरा' },
};

/**
 * Small mirrored self-view, like in a video call, so visitors can see that
 * they are still in frame. It can be minimised to a small button. The video
 * is only displayed; nothing is recorded.
 */
export function SelfView({ stream, facePresent, lang }: Props) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLVideoElement>(null);
  const t = T[lang] ?? T.en;

  useEffect(() => {
    const v = ref.current;
    if (v && stream && v.srcObject !== stream) {
      v.srcObject = stream;
      v.play().catch(() => undefined);
    }
  }, [stream, open]);

  if (!stream) return null;

  if (!open) {
    return (
      <button className="selfview-pill" data-face={facePresent} onClick={() => setOpen(true)} aria-label={t.show} title={t.show}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="6" width="13" height="12" rx="2" />
          <path d="M16 10.5 21 7.5v9l-5-3" />
        </svg>
        <span className="selfview-dot" aria-hidden="true" />
      </button>
    );
  }

  return (
    <figure className="selfview" data-face={facePresent} aria-label={t.label}>
      <video ref={ref} muted playsInline aria-hidden="true" />
      {!facePresent && <figcaption>{t.lost}</figcaption>}
      <button className="selfview-min" onClick={() => setOpen(false)} aria-label={t.hide} title={t.hide}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
    </figure>
  );
}
