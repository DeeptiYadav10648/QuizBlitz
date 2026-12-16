import { Check } from 'lucide-react';
import { getAnswerTheme } from '../../utils/colors.js';

export default function AnswerButton({
  index,
  text,
  selected = false,
  disabled = false,
  onClick,
  showText = true
}) {
  const theme = getAnswerTheme(index);

  const handlePress = () => {
    if (disabled) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(50);
      } catch {
        // Ignore browsers blocking vibration without gesture.
      }
    }
    onClick?.();
  };

  return (
    <button
      type="button"
      onClick={handlePress}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={showText ? undefined : 'Answer ' + (index + 1) + ', ' + theme.label}
      style={{ backgroundColor: theme.color, color: theme.ink }}
      className={`arena-answer group relative flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-white transition-all duration-150 motion-safe:active:translate-y-1 ${
        selected ? 'ring-4 ring-white shadow-xl' : 'ring-1 ring-white/20'
      } ${disabled ? 'cursor-not-allowed opacity-60' : 'hover:brightness-110'}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/20 text-2xl leading-none">
          {theme.shape}
        </span>
        {showText && <span className="text-base font-bold leading-snug break-words">{text}</span>}
      </div>
      {selected && (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-slate-900">
          <Check className="h-4 w-4 stroke-[3]" />
        </span>
      )}
    </button>
  );
}
