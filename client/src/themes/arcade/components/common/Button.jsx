export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  loading = false,
  disabled = false,
  type = 'button',
  ...props
}) {
  const variants = {
    primary: 'arena-btn-primary text-white border border-violet-400/30',
    secondary:
      'bg-white/10 hover:bg-white/15 text-white border border-white/15 backdrop-blur-md',
    danger: 'bg-rose-600 hover:bg-rose-500 text-white border border-rose-400/30',
    success: 'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/30',
    ghost: 'bg-transparent hover:bg-white/10 text-slate-200 border border-transparent'
  };

  const sizes = {
    sm: 'px-3.5 py-2 text-sm rounded-xl',
    md: 'px-5 py-2.5 text-sm font-semibold rounded-xl',
    lg: 'px-6 py-3.5 text-base font-bold rounded-2xl'
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`arena-button arena-button-${variant} inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      )}
      {children}
    </button>
  );
}
