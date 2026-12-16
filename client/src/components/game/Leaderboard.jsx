import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowUp, Minus, Trophy } from 'lucide-react';
import PlayerBadge from './PlayerBadge.jsx';

export default function Leaderboard({ players = [] }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="arena-glass rounded-3xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
          <Trophy className="h-6 w-6 text-amber-400" /> Top 5 Leaderboard
        </h2>
        <span className="text-xs font-semibold uppercase tracking-wider text-violet-300">
          Live Standings
        </span>
      </div>

      {players.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-300">No scores recorded yet.</p>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence>
            {players.map(player => (
              <motion.div
                key={player.playerId ?? player.nickname}
                layout={!reduceMotion}
                initial={reduceMotion ? false : { opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: reduceMotion ? 0 : 0.25 }}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-3 sm:gap-4"
              >
                <div className="flex min-w-0 items-center gap-2 sm:gap-3.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-lg font-extrabold ${
                      player.rank === 1
                        ? 'bg-[#dbfb79] text-slate-950'
                        : player.rank === 2
                          ? 'bg-slate-200 text-slate-900'
                          : player.rank === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-violet-500/30 text-violet-100'
                    }`}
                  >
                    {player.rank}
                  </span>
                  <PlayerBadge nickname={player.nickname} avatar={player.avatar} className="hidden sm:inline-grid" />
                  <span className="truncate text-lg font-bold text-white">{player.nickname}</span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {typeof player.rankDelta === 'number' && player.rankDelta > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300">
                      <ArrowUp className="h-3.5 w-3.5" /> {player.rankDelta}
                    </span>
                  )}
                  {typeof player.rankDelta === 'number' && player.rankDelta < 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-300">
                      <ArrowDown className="h-3.5 w-3.5" /> {Math.abs(player.rankDelta)}
                    </span>
                  )}
                  {player.rankDelta === 0 && (
                    <span className="text-slate-400">
                      <Minus className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <span className="font-display text-xl font-extrabold text-amber-300">
                    {player.score.toLocaleString()}
                  </span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
