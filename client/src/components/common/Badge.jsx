export default function Badge({ children, tone = 'violet', className = '' }) {
  const tones = {
    violet: 'bg-violet-500/20 text-violet-200 border-violet-400/30',
    emerald: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
    amber: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
    rose: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
    sky: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
    slate: 'bg-white/10 text-slate-200 border-white/15'
  };

  return (
    <span
      className={`arena-badge arena-badge-${tone} inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
