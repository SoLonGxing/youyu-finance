export function LogoMark({ size = 42 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="有余"
      className="logo-mark"
    >
      <rect width="64" height="64" rx="18" fill="#1E6B52" />
      <circle cx="32" cy="32" r="19" fill="#F4DFB4" />
      <g fill="none" stroke="#1E6B52" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21.5 22.5 32 33l10.5-10.5" />
        <path d="M32 33v13.5" />
        <path d="M23.5 36h17" />
        <path d="M23.5 41.5h17" />
      </g>
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <LogoMark size={compact ? 32 : 44} />
      <div className="brand-text">
        <strong>有余</strong>
        {!compact ? <span>个人理财小助手</span> : null}
      </div>
    </div>
  );
}
