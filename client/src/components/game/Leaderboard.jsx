import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Minus, Trophy } from 'lucide-react';

export default function Leaderboard({ players = [] }) {
  return (
    <div className="arena-glass rounded-3xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
          <Trophy className="h-6 w-6 text-amber-400" /> Top 5 Leaderboard
        </h3>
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
                key={player.nickname}
                layout
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.25 }}
                className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/10 px-4 py-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-lg font-extrabold ${
                      player.rank === 1
                        ? 'bg-amber-400 text-slate-950'
                        : player.rank === 2
                          ? 'bg-slate-200 text-slate-900'
                          : player.rank === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-violet-500/30 text-violet-100'
                    }`}
                  >
                    {player.rank}
                  </span>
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
