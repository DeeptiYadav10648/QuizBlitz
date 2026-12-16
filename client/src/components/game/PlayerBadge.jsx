import './LiveEffects.css';

const colors = ['#dbfb79', '#ff8b7b', '#a7b6ff', '#84e8d5'];

export const avatarOptions = [
  { id: 'bolt', label: 'Bolt' },
  { id: 'comet', label: 'Comet' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'ghost', label: 'Ghost' }
];

export default function PlayerBadge({ nickname = '', avatar, className = '' }) {
  const avatarIndex = avatarOptions.findIndex(option => option.id === avatar);
  if (avatarIndex >= 0) {
    return (
      <span className={`player-badge player-badge-portrait ${className}`} style={{ '--player-color': colors[avatarIndex] }} data-avatar={avatar} aria-hidden="true">
        <span className="player-badge-head">
          <span className="player-badge-face" />
        </span>
      </span>
    );
  }

  const initial = Array.from(nickname.trim())[0];
  const color = colors[(initial?.toLowerCase().codePointAt(0) ?? 0) % colors.length];

  return (
    <span className={`player-badge ${className}`} style={{ '--player-color': color }} aria-hidden="true">
      <span key={initial}>{initial?.toUpperCase() || '?'}</span>
    </span>
  );
}
