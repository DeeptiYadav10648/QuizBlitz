export default function Input({
  label,
  error,
  hint,
  icon: Icon,
  className = '',
  id,
  ...props
}) {
  const inputId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-200">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={inputId && (error || hint) ? `${inputId}-description` : undefined}
          className={`w-full rounded-xl border bg-[#0F0A2D]/90 px-4 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:ring-2 ${
            Icon ? 'pl-10' : ''
          } ${
            error
              ? 'border-rose-500 focus:border-rose-400 focus:ring-rose-500/30'
              : 'border-violet-400/25 focus:border-violet-400 focus:ring-violet-500/30'
          } ${className}`}
          {...props}
        />
      </div>
      {error && <p id={inputId && `${inputId}-description`} role="alert" className="text-xs font-medium text-rose-300">{error}</p>}
      {!error && hint && <p id={inputId && `${inputId}-description`} className="text-xs text-slate-400">{hint}</p>}
    </div>
  );
}
