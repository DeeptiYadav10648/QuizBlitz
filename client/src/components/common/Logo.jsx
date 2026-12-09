import { Zap } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Logo({ to = '/', size = 'md' }) {
  const sizes = {
    sm: { box: 'h-8 w-8 rounded-lg', icon: 'h-4 w-4', text: 'text-lg' },
    md: { box: 'h-10 w-10 rounded-xl', icon: 'h-5 w-5', text: 'text-xl' },
    lg: { box: 'h-12 w-12 rounded-2xl', icon: 'h-6 w-6', text: 'text-2xl' }
  }[size];

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <span
        className={`flex items-center justify-center bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-500 shadow-glow transition-transform group-hover:scale-105 ${sizes.box}`}
      >
        <Zap className={`${sizes.icon} fill-white text-white`} />
      </span>
      <span className={`font-display font-bold tracking-tight text-white ${sizes.text}`}>
        Quiz<span className="text-violet-300">Blitz</span>
      </span>
    </Link>
  );
}
