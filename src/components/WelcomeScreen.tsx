import { ARTWORK } from '../data/artwork';
import { assetUrl } from '../assetUrl';

interface Props {
  onBegin: () => void;
}

export function WelcomeScreen({ onBegin }: Props) {
  return (
    <main className="screen-center">
      <div className="intro">
        <h1>
          <img className="brand-logo" src={assetUrl('images/artsee-logo.png')} alt="ArtSee" />
        </h1>
        <p className="subtitle">Interactive Museum Experiences for Young Adults</p>
        <p className="artline">
          {ARTWORK.title} · {ARTWORK.artist}, {ARTWORK.year}
        </p>
        <p className="lead">Look closely. Details open as you look at them.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={onBegin} autoFocus>
            Begin
          </button>
        </div>
        <p className="academic">
          For academic purposes only · M.Des Capstone, NIFT Mumbai
          <br />
          Your camera video stays on this device. Nothing is recorded, saved or uploaded.
        </p>
      </div>
    </main>
  );
}
