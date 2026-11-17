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
      className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950"
    >
      <Eye aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div>
        <p className="text-sm font-semibold">{t(`${COPY[hint]}.title`)}</p>
        <p className="text-sm">{t(`${COPY[hint]}.description`)}</p>
      </div>
    </div>
  );
}
