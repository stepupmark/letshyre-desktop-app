type SendingLineProps = {
  state: "idle" | "sending" | "sent";
  // Known only while a recording uploads; without it the line just keeps moving.
  progress: number | null;
};

// On the footer's top edge. The status text beside it says the same for screen readers.
export function SendingLine({ state, progress }: SendingLineProps) {
  if (state === "idle") return null;
  return (
    <span
      aria-hidden
      dir="ltr"
      className="absolute inset-x-0 -top-px h-0.5 overflow-hidden rtl:-scale-x-100"
    >
      {state === "sent" ? (
        <span className="absolute inset-0 origin-left animate-sent bg-brand opacity-0" />
      ) : progress === null ? (
        <span className="absolute inset-y-0 start-0 w-1/4 animate-sending rounded-full bg-brand" />
      ) : (
        <span
          className="absolute inset-0 origin-left bg-brand transition-transform duration-(--duration-slow)"
          style={{ transform: `scaleX(${progress})` }}
        />
      )}
    </span>
  );
}
