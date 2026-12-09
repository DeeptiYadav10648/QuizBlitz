export default function Card({ children, className = '', ...props }) {
  return (
    <div className={`arena-glass rounded-2xl p-5 ${className}`} {...props}>
      {children}
    </div>
  );
}
