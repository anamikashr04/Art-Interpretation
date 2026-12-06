import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../assetUrl';

interface Props {
  onDone: () => void;
}

/**
 * Opening animation: the ArtSee logo is revealed from left to right, like a
 * gaze sweeping across a painting, then the tagline appears and the screen
 * fades to the welcome page. Any click or key skips it. Shortened when the
 * visitor has asked the system to reduce motion.
 */
export function Splash({ onDone }: Props) {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);
  const finish = (delay: number) => {
    setLeaving(true);
    window.setTimeout(() => {
      if (!done.current) {
        done.current = true;
        onDone();
      }
    }, delay);
  };
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => finish(reduce ? 200 : 600), reduce ? 500 : 2600);
    const key = () => finish(250);
    window.addEventListener('keydown', key);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={`splash${leaving ? ' splash-leave' : ''}`} onClick={() => finish(250)} role="presentation">
      <div className="splash-mark">
        <img className="splash-logo" src={assetUrl('images/artsee-logo.png')} alt="ArtSee" />
        <span className="splash-glow" aria-hidden="true" />
      </div>
      <p className="splash-tag">Art that responds to where you look</p>
    </div>
  );
}
