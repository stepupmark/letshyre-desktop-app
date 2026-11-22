import { Eye } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { CameraHint as Hint } from "@shared/vision/camera-incidents";
import { Notice } from "@/components/ui/notice";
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
    <Notice
      role="status"
      tone="warning"
      icon={Eye}
      title={t(`${COPY[hint]}.title`)}
      className="pointer-events-auto w-full max-w-xl animate-in duration-(--duration-base) ease-out fade-in-0 slide-in-from-top-2"
    >
      {t(`${COPY[hint]}.description`)}
    </Notice>
  );
}
