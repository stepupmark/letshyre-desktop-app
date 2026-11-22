import { Eye } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { CameraHint as Hint } from "@shared/vision/camera-incidents";
import { subscribe } from "@/lib/ipc-client";

const SHOWN_MS = 4000;
// Looking down at the keyboard while typing is expected.
const TYPING_GRACE_MS = 3000;

const COPY = {
  noFace: "violations.noFaceGuidance",
  notLooking: "violations.notLooking",
  eyesClosed: "violations.eyesClosed",
  checksUnavailable: "violations.checksUnavailable",
} as const satisfies Record<Hint, string>;

// A passing nudge from the camera checks. It never counts and never blocks.
export function CameraHint({ suppressed }: { suppressed: boolean }) {
  const { t } = useTranslation("interview");
  const [hint, setHint] = useState<Hint | null>(null);

  useEffect(() => {
    let typedAt = -Infinity;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onKey = () => {
      typedAt = performance.now();
    };
    window.addEventListener("keydown", onKey, true);
    const off = subscribe("interview.hint", ({ hint: next }) => {
      if (next === "notLooking" && performance.now() - typedAt < TYPING_GRACE_MS) return;
      setHint(next);
      clearTimeout(timer);
      timer = setTimeout(() => setHint(null), SHOWN_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey, true);
    };
  }, []);

  if (!hint || suppressed) return null;
  return (
    <div
      role="status"
      className="pointer-events-auto flex w-full max-w-xl items-start gap-3 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3"
    >
      <Eye aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-semibold text-warning">{t(`${COPY[hint]}.title`)}</p>
        <p className="text-sm text-pretty text-foreground">{t(`${COPY[hint]}.description`)}</p>
      </div>
    </div>
  );
}
