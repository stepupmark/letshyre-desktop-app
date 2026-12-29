import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { cn } from "@/lib/cn";

const MAX_DOTS = 10;

export function InterviewsUsed() {
  const { t } = useTranslation();
  const attempts = useQuery(profileQuery()).data?.attempts;
  if (!attempts) return null;
  const { max, remaining } = attempts;
  const used = Math.min(attempts.used, max);

  return (
    <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
      {max <= MAX_DOTS && (
        <span aria-hidden className="flex gap-1">
          {Array.from({ length: max }, (_, index) => (
            <span
              key={index}
              className={cn(
                "size-2 rounded-full",
                index < used ? "bg-brand" : "border border-input",
              )}
            />
          ))}
        </span>
      )}
      <p>{t("account.interviewsUsed", { used, max, remaining })}</p>
    </div>
  );
}
