import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg', drawer = false }) {
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const node = dialog.current;
    const previousFocus = document.activeElement;
    if (node.showModal) node.showModal();
    else node.setAttribute('open', '');
    if (!node.contains(document.activeElement)) closeButton.current?.focus();
    return () => {
      if (node.close) node.close();
      else node.removeAttribute('open');
      previousFocus?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={`arena-dialog arena-glass text-white ${drawer ? 'arena-dialog-drawer' : maxWidth}`}
      onCancel={event => {
        event.preventDefault();
        onClose?.();
      }}
      onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const stops = [...event.currentTarget.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
          .filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length);
        const first = stops[0];
        const last = stops.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={drawer ? 'flex h-full flex-col p-4 sm:p-6' : 'p-5 sm:p-6'}>
        <div className="mb-4 flex shrink-0 items-center justify-between gap-4">
          <h2 id={titleId} className="font-display text-xl font-bold text-white">{title}</h2>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
