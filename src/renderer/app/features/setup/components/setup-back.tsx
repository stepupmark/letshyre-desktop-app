import { useMutation } from "@tanstack/react-query";
import { ChevronLeft, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { routeForStep, useSessionStore } from "@/features/session";
import { backTarget } from "../lib/setup-steps";
import { backMutation, leaveMutation } from "../mutations/setup.mutations";

export function SetupBack() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const step = useSessionStore((state) => state.snapshot.step);
  const target = backTarget(step);
  const back = useMutation(backMutation());
  const leave = useMutation(leaveMutation());
  const isPending = back.isPending || leave.isPending;

  if (!target) return null;
  const label = t(target.label);
  // The destination is fixed at the click: main's push moves the step before the call returns.
  const goBack = () => {
    const onSuccess = () => void navigate(routeForStep(target.to));
    if (target.to === "authenticated") leave.mutate(undefined, { onSuccess });
    else back.mutate(undefined, { onSuccess });
  };

  return (
    <button
      type="button"
      aria-label={t("setupBack.to", { step: label })}
      disabled={isPending}
      onClick={goBack}
      className="-ms-1 inline-flex min-h-6 items-center gap-1 self-start rounded-md px-1 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring disabled:text-faint-foreground"
    >
      {isPending ? (
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
      ) : (
        <ChevronLeft aria-hidden className="size-4 rtl:-scale-x-100" />
      )}
      {label}
    </button>
  );
}
