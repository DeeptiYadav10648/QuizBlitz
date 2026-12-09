import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion, useReducedMotion } from 'framer-motion';
import { Crown, Medal } from 'lucide-react';
import { soundEffects } from '../../utils/soundEffects.js';

export default function Podium({ topPlayers = [] }) {
  const [step, setStep] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      setStep(3);
      return undefined;
    }
    setStep(0);
    const t1 = setTimeout(() => setStep(1), 450);
    const t2 = setTimeout(() => setStep(2), 1100);
    const t3 = setTimeout(() => {
      setStep(3);
      soundEffects.podium();
      try {
        confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
      } catch {
        // Ignore confetti failures in headless environments.
      }
    }, 1750);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [topPlayers, reduceMotion]);

  const first = topPlayers.find(p => p.rank === 1) || topPlayers[0];
  const second = topPlayers.find(p => p.rank === 2) || topPlayers[1];
  const third = topPlayers.find(p => p.rank === 3) || topPlayers[2];

  const slots = [
    {
      player: second,
      rank: 2,
      visible: step >= 2,
      height: 'h-40',
      bg: 'from-slate-300/30 to-slate-500/20 border-slate-300/40',
      badge: 'bg-slate-200 text-slate-900'
    },
    {
      player: first,
      rank: 1,
      visible: step >= 3,
      height: 'h-52',
      bg: 'from-amber-400/35 to-amber-600/20 border-amber-300/60',
      badge: 'bg-amber-400 text-slate-950'
    },
    {
      player: third,
      rank: 3,
      visible: step >= 1,
      height: 'h-32',
      bg: 'from-orange-400/30 to-amber-800/20 border-orange-400/40',
      badge: 'bg-orange-400 text-slate-950'
    }
  ];

  return (
    <div className="arena-glass rounded-3xl p-6 sm:p-8 text-center space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Final Podium</p>
        <h2 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
          Arena Champions
        </h2>
      </div>

      <div className="mx-auto grid max-w-2xl grid-cols-3 items-end gap-3 sm:gap-5 pt-4">
        {slots.map(slot => (
          <div key={slot.rank} className="flex flex-col items-center">
            {slot.player && slot.visible ? (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.4 }}
                className="mb-3 text-center w-full"
              >
                {slot.rank === 1 ? (
                  <Crown className="mx-auto mb-1 h-8 w-8 text-amber-300" />
                ) : (
                  <Medal className="mx-auto mb-1 h-6 w-6 text-slate-300" />
                )}
                <p className="truncate font-display text-lg font-extrabold text-white sm:text-xl">
                  {slot.player.nickname}
                </p>
                <p className="text-sm font-bold text-amber-300">
                  {slot.player.score.toLocaleString()} pts
                </p>
              </motion.div>
            ) : (
              <div className="mb-3 h-16" />
            )}

            <div
              className={`arena-podium-block w-full ${slot.height} rounded-t-2xl border bg-gradient-to-b ${slot.bg} flex flex-col items-center justify-start pt-4 transition-opacity duration-300 ${
                slot.player && slot.visible ? 'opacity-100' : 'opacity-25'
              }`}
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full font-display text-xl font-extrabold ${slot.badge}`}
              >
                {slot.rank}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
