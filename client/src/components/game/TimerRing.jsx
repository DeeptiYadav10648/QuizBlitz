import { motion } from 'framer-motion';

export default function TimerRing({ timeLimitSec = 20, remainingMs = 0, size = 104 }) {
  const totalMs = Math.max(1000, timeLimitSec * 1000);
  const clamped = Math.max(0, Math.min(totalMs, remainingMs));
  const progress = clamped / totalMs;
  const secondsLeft = Math.ceil(clamped / 1000);

  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const ringColor =
    secondsLeft <= 5 ? '#F43F5E' : secondsLeft <= 10 ? '#F59E0B' : '#A855F7';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="rgba(12, 7, 36, 0.75)"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transition={{ duration: 0.12, ease: 'linear' }}
        />
      </svg>
      <span className="absolute font-display text-2xl font-bold text-white">{secondsLeft}s</span>
    </div>
  );
}
