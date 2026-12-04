type LogoMarkProps = {
  className?: string;
};

/** Chain-link mark — connection, readable small, no bone silhouette. */
export function LogoMark({ className = "h-9 w-9" }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={`shrink-0 ${className}`}
      aria-hidden
      fill="none"
    >
      <rect width="40" height="40" rx="11" fill="#10b981" />
      <g
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        transform="rotate(-35 20 20)"
      >
        {/* Upper-left link */}
        <rect x="9" y="15.25" width="13.5" height="9.5" rx="4.75" />
        {/* Lower-right link */}
        <rect x="17.5" y="15.25" width="13.5" height="9.5" rx="4.75" />
      </g>
    </svg>
  );
}
