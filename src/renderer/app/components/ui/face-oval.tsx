import { m } from "motion/react";
import { cn } from "@/lib/cn";

// Where the face goes over a live camera picture. Outside the oval is dimmed, not blurred, and
// the outline turns green once the framing passes. Place it in a positioned, clipped box.
export function FaceOval({ ready }: { ready: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      {/* Swells once when the framing passes, so the candidate knows to hold still. */}
      <m.div
        animate={{ scale: ready ? [1, 1.03, 1] : 1 }}
        transition={{ duration: 0.45, ease: "easeInOut" }}
        className={cn(
          "aspect-3/4 h-4/5 rounded-[50%] border-2 shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)] transition-colors",
          ready ? "border-success" : "border-dashed border-on-media/80",
        )}
      />
    </div>
  );
}
