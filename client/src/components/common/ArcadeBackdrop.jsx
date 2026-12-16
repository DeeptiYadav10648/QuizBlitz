import { useEffect, useRef } from 'react';
import './ArcadeBackdrop.css';

export default function ArcadeBackdrop() {
  const layer = useRef(null);

  useEffect(() => {
    const node = layer.current;
    const pointerMotion = window.matchMedia?.('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    if (!pointerMotion) return undefined;
    let frame = 0;
    let x = 0;
    let y = 0;

    function paint() {
      frame = 0;
      node.style.setProperty('--arcade-drift-x', x + 'px');
      node.style.setProperty('--arcade-drift-y', y + 'px');
    }

    function move(event) {
      if (event.pointerType === 'touch') return;
      x = (event.clientX / window.innerWidth - .5) * 20;
      y = (event.clientY / window.innerHeight - .5) * 20;
      if (!frame) frame = window.requestAnimationFrame(paint);
    }

    function reset() {
      if (frame) window.cancelAnimationFrame(frame);
      x = 0;
      y = 0;
      paint();
    }

    function syncPreference() {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', reset);
      reset();
      if (pointerMotion.matches) {
        window.addEventListener('pointermove', move, { passive: true });
        document.addEventListener('pointerleave', reset);
      }
    }

    syncPreference();
    pointerMotion.addEventListener?.('change', syncPreference);
    return () => {
      pointerMotion.removeEventListener?.('change', syncPreference);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', reset);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="arcade-backdrop" aria-hidden="true" ref={layer}>
      <div className="arcade-backdrop-drift">
        <span className="arcade-backdrop-grid arcade-backdrop-grid--left" />
        <span className="arcade-backdrop-grid arcade-backdrop-grid--right" />
        <span className="arcade-backdrop-piece arcade-backdrop-diamond" />
        <span className="arcade-backdrop-piece arcade-backdrop-cross" />
        <span className="arcade-backdrop-piece arcade-backdrop-ring" />
        <span className="arcade-backdrop-piece arcade-backdrop-button" />
        <span className="arcade-backdrop-piece arcade-backdrop-bolt" />
        <span className="arcade-backdrop-piece arcade-backdrop-spark" />
      </div>
    </div>
  );
}
