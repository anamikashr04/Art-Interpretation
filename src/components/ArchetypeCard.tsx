import { useEffect, useRef, useState } from 'react';
import { ARTWORK } from '../data/artwork';
import { assetUrl } from '../assetUrl';
import type { Archetype, VisitStats } from '../services/archetype';
import { REGIONS } from '../data/regions';

const total = REGIONS.length;

interface Props {
  archetype: Archetype;
  stats: VisitStats;
  titles: Record<string, string>;
}

const SITE = 'https://anamikashr04.github.io/Art-Interpretation/';
const W = 1080, H = 1350;
const GOLD = '#d9b06a', INK = '#f3eee6', BG = '#141414';

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      y += lh;
      line = w;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}

/** Draws the front or back of the card as a 1080 x 1350 image. */
async function drawCard(side: 'front' | 'back', a: Archetype, st: VisitStats, titles: Record<string, string>) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  const font = (w: number, s: number) => `${w} ${s}px Inter, Arial, sans-serif`;
  try {
    const logo = await loadImg(assetUrl('images/artsee-logo.png'));
    const lw = 300, lh = (lw * logo.height) / logo.width;
    ctx.drawImage(logo, (W - lw) / 2, H - 90 - lh, lw, lh);
  } catch {
    /* logo optional */
  }
  if (side === 'front') {
    try {
      const art = await loadImg(ARTWORK.imageSrc);
      const ah = 560, aw = (ah * art.width) / art.height;
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, 400, 260, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(art, W / 2 - aw / 2, 400 - ah / 2 + 60, aw, ah);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(W / 2, 400, 260, 0, Math.PI * 2);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 4;
      ctx.stroke();
    } catch {
      /* painting optional */
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD;
    ctx.font = font(600, 34);
    ctx.fillText('YOU ARE A', W / 2, 760);
    ctx.fillStyle = INK;
    ctx.font = font(700, 96);
    ctx.fillText(a.name, W / 2, 870);
    ctx.font = font(400, 40);
    wrap(ctx, a.tagline, W / 2, 950, W - 220, 54);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = font(600, 34);
    ctx.fillText(`${a.name.toUpperCase()} · ${ARTWORK.title.toUpperCase()}`, 110, 150);
    ctx.fillStyle = INK;
    ctx.font = font(400, 38);
    let y = wrap(ctx, a.because, 110, 230, W - 220, 52) + 20;
    ctx.fillStyle = GOLD;
    ctx.font = font(600, 30);
    ctx.fillText('WHAT YOU DISCOVERED', 110, y);
    y += 60;
    ctx.font = font(400, 38);
    const top = [...st.details].sort((x, z) => z.seconds - x.seconds).slice(0, 10);
    for (const d of top) {
      ctx.fillStyle = INK;
      ctx.fillText(titles[d.regionId] ?? d.regionId, 110, y);
      ctx.fillStyle = '#9a948a';
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round(d.seconds)} s`, W - 110, y);
      ctx.textAlign = 'left';
      y += 58;
    }
    y += 20;
    ctx.fillStyle = GOLD;
    ctx.font = font(600, 30);
    ctx.fillText(`${st.discovered} OF ${total} DETAILS · ${Math.round(st.totalSeconds)} S WITH THE PAINTING`, 110, y);
    ctx.fillStyle = '#9a948a';
    ctx.font = font(400, 28);
    ctx.fillText('Try it: anamikashr04.github.io/Art-Interpretation', 110, H - 230);
  }
  return c;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));

/**
 * Keepsake card with a front (the archetype) and a back (what was discovered).
 * It can be saved as images, shared through the phone's share sheet, or a summary
 * can be opened in WhatsApp. The phone number is used only to open the link and
 * is never stored or logged.
 */
export function ArchetypeCard({ archetype, stats, titles }: Props) {
  const [flipped, setFlipped] = useState(false);
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const front = useRef<HTMLCanvasElement | null>(null);
  const back = useRef<HTMLCanvasElement | null>(null);
  const [urls, setUrls] = useState<{ f: string; b: string } | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([drawCard('front', archetype, stats, titles), drawCard('back', archetype, stats, titles)]).then(([f, b]) => {
      if (!alive) return;
      front.current = f;
      back.current = b;
      setUrls({ f: f.toDataURL('image/png'), b: b.toDataURL('image/png') });
    });
    return () => {
      alive = false;
    };
  }, [archetype, stats, titles]);

  const files = async () => {
    if (!front.current || !back.current) return [];
    const [f, b] = await Promise.all([toBlob(front.current), toBlob(back.current)]);
    return [new File([f], 'ArtSee-card-front.png', { type: 'image/png' }), new File([b], 'ArtSee-card-back.png', { type: 'image/png' })];
  };
  const download = async () => {
    for (const f of await files()) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    setMsg('Card saved as two images.');
  };
  const share = async () => {
    const fs = await files();
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: fs })) {
      try {
        await nav.share({ files: fs, title: 'My ArtSee card', text: `I am a ${archetype.name}. ${SITE}` });
      } catch {
        /* cancelled */
      }
    } else setMsg('Sharing images is not supported in this browser. Save the card instead.');
  };
  const text = `My ArtSee card: I am a ${archetype.name}. ${archetype.because} I discovered ${stats.discovered} of ${REGIONS.length} details in ${ARTWORK.title}. Try it: ${SITE}`;
  const digits = phone.replace(/\D/g, '');
  const sendWhatsApp = () => {
    if (digits.length < 10) {
      setMsg('Enter your WhatsApp number with the country code, for example 91 98765 43210.');
      return;
    }
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    setMsg('WhatsApp opens with your summary. Attach the saved card images to the chat if you like.');
  };

  return (
    <section className="archetype" aria-label="Your archetype card">
      <p className="eyebrow">Your keepsake</p>
      <button className={`card-flip${flipped ? ' flipped' : ''}`} onClick={() => setFlipped((f) => !f)} aria-label={flipped ? 'Show front of card' : 'Show back of card'}>
        {urls ? <img src={flipped ? urls.b : urls.f} alt={flipped ? `Back of card: ${archetype.because}` : `Front of card: you are a ${archetype.name}. ${archetype.tagline}`} /> : <span className="spinner" aria-hidden="true" />}
      </button>
      <p className="field-hint">Tap the card to turn it over. Worked out on this device from what you opened; nothing is stored.</p>
      <div className="actions">
        <button className="btn" onClick={download}>
          Save card
        </button>
        <button className="btn" onClick={share}>
          Share card
        </button>
      </div>
      <label className="field-label" htmlFor="wa">
        Send to my WhatsApp
      </label>
      <div className="wa-row">
        <input id="wa" type="tel" inputMode="tel" autoComplete="tel" placeholder="Country code and number" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button className="btn" onClick={sendWhatsApp}>
          Open WhatsApp
        </button>
      </div>
      {msg && (
        <p className="field-hint" role="status">
          {msg}
        </p>
      )}
    </section>
  );
}
