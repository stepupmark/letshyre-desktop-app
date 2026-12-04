import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { TEXT_SIZES, textSizeSchema } from "@shared/display/text-size";
import { setTextSizeMutation } from "../mutations/display.mutations";
import { textSizeQuery } from "../queries/display.queries";

// Main applies the size to every window, the interview included, and keeps it for next time.
export function TextSizeSelect({ className }: { className?: string }) {
  const { t } = useTranslation();
  const id = useId();
  const queryClient = useQueryClient();
  const size = useQuery(textSizeQuery());
  const save = useMutation({
    ...setTextSizeMutation(),
    onSuccess: (_data, next) => queryClient.setQueryData(textSizeQuery().queryKey, next),
  });

  return (
    <div className={cn("flex items-center gap-2 text-sm", className)}>
      <label htmlFor={id} className="whitespace-nowrap text-muted-foreground">
        {t("account.nav.textSize")}
      </label>
      <select
        id={id}
        value={size.data ?? "default"}
        disabled={!size.data || save.isPending}
        onChange={(event) => {
          const parsed = textSizeSchema.safeParse(event.target.value);
          if (parsed.success) save.mutate(parsed.data);
        }}
        className="h-8 rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-50"
      >
        {TEXT_SIZES.map((option) => (
          <option key={option} value={option}>
            {t(`account.nav.textSizes.${option}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
