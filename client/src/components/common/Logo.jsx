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
        className={`logo-mark flex items-center justify-center border border-[#a5a3fa] bg-[#4d4ced] transition-transform motion-safe:group-hover:-rotate-6 ${sizes.box}`}
      >
        <Zap className={`${sizes.icon} fill-[#dbfb79] text-[#dbfb79]`} aria-hidden="true" />
      </span>
      <span className={`font-display font-bold tracking-tight text-white ${sizes.text}`}>
        Quiz<span className="logo-accent text-[#dbfb79]">Blitz</span>
      </span>
    </Link>
  );
}
