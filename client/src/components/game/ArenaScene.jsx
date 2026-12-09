import { motion, useReducedMotion } from 'framer-motion';

export default function ArenaScene({ children, phase, round }) {
  const reduceMotion = useReducedMotion();
  const scene = phase === 'ENDED' ? 'PODIUM' : phase;
  return (
    <motion.section
      key={scene + ':' + round}
      className="arena-scene w-full"
      data-phase={phase}
      initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 390, damping: 29 }}
    >
      {children}
    </motion.section>
  );
}
