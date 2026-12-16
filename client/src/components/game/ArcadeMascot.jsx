import { useState } from 'react';
import zipArt from '../../assets/quizblitz-zip.webp';
import './ArcadeMascot.css';

export default function ArcadeMascot({ mood = 'idle', character = 'zip', interactive = false, className = '' }) {
  const [wave, setWave] = useState(0);
  const name = character === 'pip' ? 'Pip' : 'Zip';
  const art = (
    <span key={`${mood}-${wave}`} className={`arcade-mascot-art arcade-mascot-${character}`} aria-hidden="true">
      {character === 'pip'
        ? <span className="arcade-mascot-pip-face"><i /><i /></span>
        : <img src={zipArt} alt="" width="192" height="192" draggable="false" />}
    </span>
  );

  const classes = `arcade-mascot arcade-mascot--${wave ? 'cheer' : mood} ${className}`;
  if (!interactive) return <span className={classes} aria-hidden="true">{art}</span>;

  return (
    <button
      type="button"
      className={`${classes} arcade-mascot-action`}
      onClick={() => setWave(count => count + 1)}
      aria-label={`High-five ${name}`}
      title={`High-five ${name}`}
    >
      {art}
      {wave > 0 && <span key={wave} className="arcade-mascot-five" aria-hidden="true">✦</span>}
      <span className="sr-only" role="status">{wave > 0 && `${name} high-fives you! ${wave}`}</span>
    </button>
  );
}
