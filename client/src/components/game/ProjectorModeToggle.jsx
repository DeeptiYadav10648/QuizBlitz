import { Monitor, Smartphone } from 'lucide-react';

export const PROJECTOR_ONLY_KEY = 'qb_projector_only';

export function getProjectorOnlyPreference() {
  try {
    return localStorage.getItem(PROJECTOR_ONLY_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setProjectorOnlyPreference(enabled) {
  try {
    localStorage.setItem(PROJECTOR_ONLY_KEY, String(Boolean(enabled)));
  } catch {
    // Ignore storage errors in private browsing or restricted tests.
  }
}

export default function ProjectorModeToggle({
  value = true,
  onChange,
  disabled = false,
  compact = false
}) {
  const Icon = value ? Monitor : Smartphone;
  const label = value ? 'Projector-only' : 'Show on phones';
  const hint = value
    ? 'Questions stay on host screen; players see color shapes only'
    : 'Questions and choices also appear on player devices';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(value)}
      aria-label={`Question display mode: ${label}`}
      title={hint}
      disabled={disabled}
      onClick={() => onChange?.(!value)}
      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 disabled:opacity-60 ${
        value
          ? 'border-violet-400/40 bg-violet-500/20 text-violet-100 hover:bg-violet-500/30'
          : 'border-emerald-400/45 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
      {!compact && (
        <span className="hidden text-[11px] font-normal text-slate-300 xl:inline">
          · {value ? 'Host screen' : 'Host + phones'}
        </span>
      )}
    </button>
  );
}
