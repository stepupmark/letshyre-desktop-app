import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

// The interview's strike counter. The rules page shows the same one, so it is familiar later.
export function StrikeCount({ count, max }: { count: number; max: number }) {
  const { t } = useTranslation();
  const Shield = count > 0 ? ShieldAlert : ShieldCheck;
  return (
    <p
      className={cn(
        "flex items-center gap-1.5 text-sm tabular-nums",
        count > 0 ? "font-medium text-warning" : "text-muted-foreground",
      )}
    >
      <Shield aria-hidden className="size-4" />
      {t("interviewWindow.strikes", { count, max })}
    </p>
  );
}
