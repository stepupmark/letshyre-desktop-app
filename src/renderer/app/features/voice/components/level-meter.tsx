import { cn } from "@/lib/cn";
import { m, useSpring } from "motion/react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

// The microphone's live level, so a muted or dead mic shows before the answer is lost.
export function LevelMeter({ level, className }: { level: number; className?: string }) {
  const { t } = useTranslation("questions");
  const percent = Math.min(100, Math.round(Math.sqrt(level) * 100));
  // A spring between readings, so the bar breathes with the voice instead of flickering.
  const scale = useSpring(0, { stiffness: 400, damping: 35 });
  useEffect(() => scale.set(percent / 100), [scale, percent]);
  return (
    <div
      role="meter"
      aria-label={t("voice.inputLevel")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn("h-2 w-40 overflow-hidden rounded-full bg-muted", className)}
    >
      <m.div className="h-full origin-left bg-primary rtl:origin-right" style={{ scaleX: scale }} />
    </div>
  );
}
