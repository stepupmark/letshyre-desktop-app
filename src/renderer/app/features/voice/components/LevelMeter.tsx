import { useTranslation } from "react-i18next";

// The microphone's live level, so a muted or dead mic shows before the answer is lost.
export function LevelMeter({ level }: { level: number }) {
  const { t } = useTranslation("questions");
  const percent = Math.min(100, Math.round(Math.sqrt(level) * 100));
  return (
    <div
      role="meter"
      aria-label={t("voice.inputLevel")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-2 w-40 overflow-hidden rounded-full bg-muted"
    >
      <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
    </div>
  );
}
