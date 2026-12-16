import './LiveEffects.css';

const arrangements = {
  join: { count: 8, spread: .9, kinds: ['spark', 'dot', 'comet'] },
  question: { count: 6, spread: 1, kinds: ['comet', 'dot', 'spark'] },
  correct: { count: 14, spread: 1.15, kinds: ['spark', 'ribbon', 'dot'] },
  partial: { count: 8, spread: .85, kinds: ['spark', 'dot'] },
  miss: { count: 5, spread: .64, kinds: ['halo', 'dot'] },
  final: { count: 20, spread: 1.25, kinds: ['spark', 'ribbon', 'dot', 'balloon'] }
};

const colors = ['#3a38e8', '#c4e954', '#ff785f', '#a7a4ff', '#55cbb6'];

export default function LiveEffects({ variant }) {
  const effect = arrangements[variant];
  if (!effect) return null;

  return (
    <span className="live-effects" data-effect={variant} aria-hidden="true" key={variant}>
      {Array.from({ length: effect.count }, (_, index) => {
        const kind = effect.kinds[index % effect.kinds.length];
        const side = index % 2 === 0 ? -1 : 1;
        const rise = (42 + index % 5 * 13) * effect.spread;
        const style = {
          '--piece-color': colors[(index + (variant === 'question' ? 2 : 0)) % colors.length],
          '--piece-left': side < 0 ? (8 + index % 5 * 5) + '%' : (92 - index % 5 * 5) + '%',
          '--piece-top': (26 + index % 6 * 10) + '%',
          '--piece-drift': (side * (28 + index % 4 * 14) * effect.spread) + 'px',
          '--piece-rise': -(kind === 'balloon' ? rise + 70 : rise) + 'px',
          '--piece-spin': side * (35 + index % 4 * 56) + 'deg',
          '--piece-size': (.48 + index % 4 * .2) + 'rem',
          '--piece-delay': (index % 6 * 55) + 'ms'
        };
        return <span key={index} className={`live-effects-piece live-effects-${kind}`} style={style} />;
      })}
    </span>
  );
}
