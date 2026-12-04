import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { motionQuery } from "../queries/display.queries";
import { setMotionMutation } from "../mutations/display.mutations";

// Keeps movement off in every window, even when Windows has animations on.
export function MotionToggle() {
  const { t } = useTranslation();
  const id = useId();
  const queryClient = useQueryClient();
  const preference = useQuery(motionQuery());
  const save = useMutation({
    ...setMotionMutation(),
    onSuccess: (_data, next) => queryClient.setQueryData(motionQuery().queryKey, next),
  });

  return (
    <div className="flex items-center gap-2 text-sm">
      <Checkbox
        id={id}
        checked={preference.data === "reduced"}
        disabled={!preference.data || save.isPending}
        onCheckedChange={(checked) => save.mutate(checked === true ? "reduced" : "system")}
        className="size-4"
      />
      <label htmlFor={id} className="whitespace-nowrap text-muted-foreground">
        {t("account.nav.reduceMotion")}
      </label>
    </div>
  );
}
