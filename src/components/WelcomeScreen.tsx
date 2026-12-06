import { ARTWORK } from '../data/artwork';
import { assetUrl } from '../assetUrl';

interface Props {
  onBegin: () => void;
}

export function WelcomeScreen({ onBegin }: Props) {
  return (
    <main className="screen-center">
      <div className="intro">
        <p className="eyebrow">Research prototype</p>
        <h1>
          <img className="brand-logo" src={assetUrl('images/artsee-logo.png')} alt="ArtSee" />
        </h1>
        <p className="artline">
          {ARTWORK.title} · {ARTWORK.artist}, {ARTWORK.year}
        </p>
        <p className="lead">Take your time with one painting. Details open as you look at them.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={onBegin} autoFocus>
            Begin
          </button>
        </div>
        <p className="note">M.Des Capstone Project, NIFT Mumbai. Prototype 1 of 2.</p>
      </div>
    </main>
  );
}
