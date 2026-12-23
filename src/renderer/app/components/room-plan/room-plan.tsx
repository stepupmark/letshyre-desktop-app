import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { RoomPart } from "./room-parts";

export type PartState = "idle" | "live" | "passed" | "warning" | "fault";

function Part({
  state = "idle",
  absent = false,
  children,
}: {
  state: PartState | undefined;
  absent?: boolean;
  children: ReactNode;
}) {
  return (
    <g
      strokeWidth={state === "warning" || state === "fault" ? 2.75 : 1.75}
      strokeDasharray={absent ? "4 4" : undefined}
      className={cn(
        "transition-[stroke,fill] duration-(--duration-slow)",
        state === "idle" && "fill-surface-tint stroke-input",
        state === "live" && "fill-card stroke-brand",
        state === "passed" && "fill-card stroke-success",
        state === "warning" && "fill-warning-muted stroke-warning",
        state === "fault" && "fill-destructive-muted stroke-destructive",
      )}
    >
      {children}
    </g>
  );
}

type RoomPlanProps = {
  parts?: Partial<Record<RoomPart, PartState>>;
  scanning?: boolean;
  // Drawn on the monitor: the candidate's camera, or the apps that are open.
  screen?: ReactNode;
  // Only the monitor and what stands around it, larger.
  closeUp?: boolean;
  className?: string;
};

// The desk seen from behind the candidate. It repeats what the text says, so it is hidden
// from screen readers.
export function RoomPlan({
  parts = {},
  scanning = false,
  screen,
  closeUp = false,
  className,
}: RoomPlanProps) {
  return (
    <div aria-hidden className={cn("relative w-full", className)}>
      <svg
        viewBox={closeUp ? "76 28 168 152" : "0 0 320 240"}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="block w-full"
      >
        <g strokeWidth={1.75} className="fill-none stroke-brand/40">
          {!closeUp && <path d="M44 176v60M276 176v60" />}
          <rect x="28" y="168" width="264" height="8" rx="2" />
        </g>

        {!closeUp && (
          <>
            <Part state={parts.network}>
              <path fill="none" d="M40 68a24 24 0 0 1 34 0M47 76a14 14 0 0 1 20 0" />
              <circle cx="57" cy="85" r="2.5" />
            </Part>
            <Part
              state={parts.display}
              absent={parts.display !== "warning" && parts.display !== "fault"}
            >
              <path d="M270 128v40M258 168h24" />
              <rect x="242" y="84" width="56" height="44" rx="4" />
            </Part>
            <Part state={parts.computer}>
              <rect x="236" y="182" width="28" height="48" rx="4" />
              <path d="M243 191h14M243 198h14" />
            </Part>
            <Part state={parts.phone}>
              <rect x="56" y="144" width="14" height="24" rx="3" />
              <path d="M61 163h4" />
            </Part>
          </>
        )}
        <Part state={parts.screen}>
          <path d="M160 138v30M138 168h44" />
          <rect x="88" y="50" width="144" height="88" rx="6" />
          <path d="M88 64h144" />
        </Part>
        {scanning && (
          <path
            d="M94 68h132"
            strokeWidth={2}
            className="animate-room-scan stroke-brand motion-reduce:hidden"
          />
        )}
        <Part state={parts.camera}>
          <rect x="147" y="35" width="26" height="15" rx="7.5" />
          <circle cx="160" cy="42.5" r="3" />
        </Part>
        <Part state={parts.keyboard}>
          <rect x="86" y="160" width="40" height="8" rx="2.5" />
        </Part>
        <Part state={parts.microphone}>
          <path fill="none" d="M201 153a7 7 0 0 0 14 0M208 160v8M202 168h12" />
          <rect x="204" y="143" width="8" height="14" rx="4" />
        </Part>
        {!closeUp && (
          <>
            {parts.people && (
              <Part state={parts.people}>
                <path d="M48 238c0-18 12-27 29-27s29 9 29 27" />
                <circle cx="77" cy="199" r="13" />
              </Part>
            )}
            <Part state={parts.you}>
              <path d="M116 238c0-26 18-38 44-38s44 12 44 38" />
              <circle cx="160" cy="186" r="18" />
            </Part>
          </>
        )}
      </svg>
      {screen && (
        <div
          className={cn(
            "absolute overflow-hidden",
            closeUp
              ? "inset-x-[7.8%] top-[24.4%] h-[47.3%] rounded-b-md"
              : "inset-x-[28%] top-[27.2%] h-[29.8%] rounded-b-sm",
          )}
        >
          {screen}
        </div>
      )}
    </div>
  );
}
