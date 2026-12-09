export default function ArenaMascot({ className = '' }) {
  return (
    <div className={`arena-mascot ${className}`} aria-hidden="true">
      <span className="arena-mascot-shadow" />
      <div className="arena-mascot-float">
        <i className="arena-mascot-antenna" />
        <div className="arena-mascot-shell">
          <i className="arena-mascot-ear arena-mascot-ear-left" />
          <i className="arena-mascot-ear arena-mascot-ear-right" />
          <div className="arena-mascot-face">
            <i className="arena-mascot-eye" />
            <i className="arena-mascot-eye" />
            <i className="arena-mascot-smile" />
          </div>
        </div>
      </div>
    </div>
  );
}
