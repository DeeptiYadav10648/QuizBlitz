import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { motion, useReducedMotion } from 'framer-motion';
import { Flag } from 'lucide-react';
import { soundEffects } from '../../utils/soundEffects.js';
import PlayerBadge from './PlayerBadge.jsx';
import ArcadeMascot from './ArcadeMascot.jsx';
import LiveEffects from './LiveEffects.jsx';
import './LiveRoom.css';

const colors = ['#dbfb79', '#ded9ff', '#ffbdab'];

export default function Podium({ topPlayers = [], celebrate = true }) {
  const reduceMotion = useReducedMotion();
  const hasPlayers = topPlayers.length > 0;
  const animateResults = celebrate && !reduceMotion;

  useEffect(() => {
    if (!animateResults || !hasPlayers) return undefined;
    const reveal = setTimeout(() => {
      soundEffects.podium();
      confetti({
        particleCount: 85, spread: 70, origin: { y: .62 },
        colors: ['#3a38e8', '#dbfb79', '#ff8b7b'], disableForReducedMotion: true
      });
    }, 440);
    return () => clearTimeout(reveal);
  }, [animateResults, hasPlayers]);

  if (!hasPlayers) {
    return (
      <section className="paper-podium paper-podium-empty">
        <span className="paper-podium-symbol"><Flag size={26} aria-hidden="true" /></span>
        <h2>Game ended</h2>
        <p>No players made it onto the podium. Open the game report for the session details.</p>
      </section>
    );
  }

  return (
    <section className="paper-podium live-stage">
      <div className="paper-podium-header">
        <ArcadeMascot mood={animateResults ? 'cheer' : 'idle'} className="podium-companion" />
        <h2>Arena Champions</h2>
      </div>
      <ol className="paper-podium-results">
        {topPlayers.slice(0, 3).map((player, index) => (
          <motion.li
            key={player.rank}
            className="paper-podium-entry"
            style={{ '--podium-slot': colors[index] }}
            initial={animateResults ? { opacity: 0, y: 18, rotate: index === 0 ? -3 : 3 } : false}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={animateResults ? { delay: .12 * index, type: 'spring', stiffness: 350, damping: 25 } : { duration: 0 }}
          >
            <PlayerBadge nickname={player.nickname} avatar={player.avatar} />
            <span className="paper-podium-rank" aria-label={`Rank ${player.rank}`}>#{player.rank}</span>
            <strong>{player.nickname}</strong>
            <span className="paper-podium-score">{player.score.toLocaleString()} pts</span>
          </motion.li>
        ))}
      </ol>
      {celebrate && <LiveEffects variant="final" />}
    </section>
  );
}
