// The setup path with one branch that leads off it to a screen that isn't there.
export function OffPathArt() {
  return (
    <svg aria-hidden viewBox="0 0 320 136" fill="none" className="h-34 w-80 rtl:-scale-x-100">
      <path d="M40 36H148M172 36H280" strokeWidth="2" className="stroke-border" />
      <circle cx="60" cy="36" r="6" className="fill-muted-foreground" />
      <circle cx="260" cy="36" r="6" strokeWidth="2" className="fill-card stroke-input" />
      <circle cx="160" cy="36" r="12" strokeWidth="2" className="fill-brand-muted stroke-primary" />
      <circle cx="160" cy="36" r="5" className="fill-primary" />
      <path
        d="M160 48V80Q160 93 173 93H196"
        strokeWidth="2"
        strokeDasharray="4 5"
        strokeLinecap="round"
        className="stroke-input"
      />
      <rect
        x="200"
        y="68"
        width="80"
        height="52"
        rx="8"
        strokeWidth="2"
        strokeDasharray="4 5"
        strokeLinecap="round"
        className="stroke-input"
      />
      <path
        d="M228 82l24 24M252 82l-24 24"
        strokeWidth="2"
        strokeLinecap="round"
        className="stroke-muted-foreground"
      />
    </svg>
  );
}

// The same path, broken at the step the candidate is on.
export function BrokenPathArt() {
  return (
    <svg aria-hidden viewBox="0 0 320 104" fill="none" className="h-26 w-80 rtl:-scale-x-100">
      <path d="M40 52H112M208 52H280" strokeWidth="2" className="stroke-border" />
      <path
        d="M118 52H130M190 52H202"
        strokeWidth="2"
        strokeLinecap="round"
        className="stroke-input"
      />
      <circle cx="60" cy="52" r="6" className="fill-muted-foreground" />
      <circle cx="260" cy="52" r="6" strokeWidth="2" className="fill-card stroke-input" />
      <circle
        cx="160"
        cy="52"
        r="22"
        strokeWidth="2"
        className="fill-destructive-muted stroke-destructive-border"
      />
      <path d="M160 41v13" strokeWidth="3" strokeLinecap="round" className="stroke-destructive" />
      <circle cx="160" cy="63" r="2" className="fill-destructive" />
    </svg>
  );
}
