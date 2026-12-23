import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

type StrikeCountProps = { count: number; max: number; chip?: boolean };

// The interview's strike counter. The rules page shows the same one, so it is familiar later.
export function StrikeCount({ count, max, chip = false }: StrikeCountProps) {
  const { t } = useTranslation();
  const Shield = count > 0 ? ShieldAlert : ShieldCheck;
  const tone = count === 0 ? "clear" : count >= max - 1 ? "final" : "struck";
  return (
    <p
      className={cn(
        "flex items-center gap-1.5 font-figures text-sm",
        tone === "clear" ? (chip ? "text-foreground" : "text-muted-foreground") : "font-medium",
        tone === "struck" && "text-warning",
        tone === "final" && "text-destructive",
        chip && "h-9 rounded-md border px-3 transition-colors duration-(--duration-page)",
        chip && tone === "clear" && "border-transparent bg-muted",
        chip && tone === "struck" && "border-warning/40 bg-warning-muted",
        chip && tone === "final" && "border-destructive-border bg-destructive-muted",
      )}
    >
      <Shield aria-hidden className="size-4" />
      {t("interviewWindow.strikes", { count, max })}
    </p>
  );
}
