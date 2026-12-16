import { CheckCircle2 } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { getAnswerTheme } from '../../utils/colors.js';

export default function RevealChart({ question, reveal }) {
  const reduceMotion = useReducedMotion();
  if (!question || !reveal) return null;

  if (question.type === 'TYPE_ANSWER') {
    const accepted = reveal.acceptedAnswers || [];
    return (
      <div className="arena-glass rounded-3xl p-6 text-center space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-violet-300">
          Accepted Short Answers
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {accepted.map((ans, idx) => (
            <span
              key={`${ans}-${idx}`}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-2 text-lg font-bold text-emerald-100"
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-300" /> {ans}
            </span>
          ))}
        </div>
      </div>
    );
  }

  const options = question.options || [];
  const distribution = reveal.distribution || {};
  const correctIds = new Set(reveal.correctIds || []);
  const maxCount = Math.max(1, ...options.map(o => distribution[o.id] || 0));

  return (
    <div className="arena-glass rounded-3xl p-6 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end min-h-[210px]">
        {options.map((opt, idx) => {
          const theme = getAnswerTheme(idx);
          const count = distribution[opt.id] || 0;
          const pct = Math.round((count / maxCount) * 100);
          const isCorrect = correctIds.has(opt.id);
          const isPoll = question.type === 'POLL';

          return (
            <div key={opt.id} className="flex flex-col items-stretch gap-2">
              <div className="flex items-end justify-center h-36 rounded-2xl bg-black/25 p-2">
                <motion.div
                  initial={reduceMotion ? false : { height: 0 }}
                  animate={{ height: `${Math.max(12, pct)}%` }}
                  transition={{ duration: reduceMotion ? 0 : 0.42, ease: 'easeOut' }}
                  style={{ backgroundColor: theme.color, color: theme.ink }}
                  className="flex min-h-7 w-full items-start justify-center rounded-xl font-display text-lg font-bold"
                >
                  {count}
                </motion.div>
              </div>
              <div
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
                  isCorrect
                    ? 'border-emerald-400 bg-emerald-500/20 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300'
                }`}
              >
                <span className="truncate">
                  <span className="mr-1.5">{theme.shape}</span>
                  {opt.text}
                </span>
                {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
