export default function Spinner({ label = 'Loading...', size = 'md' }) {
  const sizes = {
    sm: 'h-5 w-5 border-2',
    md: 'h-8 w-8 border-[3px]',
    lg: 'h-12 w-12 border-4'
  };

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8 text-slate-300">
      <div
        className={`animate-spin rounded-full border-violet-400/25 border-t-violet-400 ${sizes[size]}`}
      />
      {label && <p className="text-sm font-medium">{label}</p>}
    </div>
  );
}
