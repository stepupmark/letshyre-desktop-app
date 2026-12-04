import { useTranslation } from "react-i18next";
import type { ScoreBand } from "@shared/scorecard/scorecard.schema";
import { BAND_SOLID } from "@/lib/bands";
import { Fill } from "@/components/ui/motion";
import { cn } from "@/lib/cn";
import { passwordStrength, type Strength } from "../../lib/password";

const STRENGTH = ["", "weak", "fair", "good", "strong"] as const;
const BANDS: Record<Strength, ScoreBand> = {
  0: "low",
  1: "low",
  2: "partial",
  3: "strong",
  4: "strong",
};

export function StrengthMeter({ password }: { password: string }) {
  const { t } = useTranslation();
  const strength = passwordStrength(password);
  if (strength === 0) return null;
  const label = STRENGTH[strength] || "weak";
  const tip =
    strength === 1
      ? t("forgot.strength.tipWeak")
      : strength === 2
        ? t("forgot.strength.tipFair")
        : null;
  return (
    <div className="flex flex-col gap-1.5" aria-live="polite">
      <div aria-hidden className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((level) => (
          <Fill
            key={level}
            amount={level <= strength ? 1 : 0}
            className="h-1 rounded-full bg-muted"
            fillClassName={cn("transition-colors", BAND_SOLID[BANDS[strength]])}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {t("forgot.strength.label")}:{" "}
        <span className="font-medium text-foreground">{t(`forgot.strength.${label}`)}</span>
        {tip && <> {tip}</>}
      </p>
    </div>
  );
}
