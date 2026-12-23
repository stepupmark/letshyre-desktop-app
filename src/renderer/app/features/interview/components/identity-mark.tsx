// The setup photo and the camera, apart: the pair did not match.
export function IdentityMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 160 120"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {[12, 88].map((x) => (
        <g key={x} transform={`translate(${x} 26)`} className="fill-card stroke-brand/60">
          <rect width="60" height="68" rx="6" />
          <circle cx="30" cy="26" r="10" />
          <path d="M11 60c0-12 8-18 19-18s19 6 19 18" />
        </g>
      ))}
      <path d="M80 30v8M80 48v8M80 66v8M80 84v8" className="fill-none stroke-warning" />
    </svg>
  );
}
