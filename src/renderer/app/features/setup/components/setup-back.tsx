import { useMutation } from "@tanstack/react-query";
import { ChevronLeft, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { routeForStep, useSessionStore } from "@/features/session";
import { backTarget } from "../lib/setup-steps";
import { backMutation, leaveMutation } from "../mutations/setup.mutations";

type SetupBackButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pending?: boolean;
};

// The look of every back link in setup, for steps that also move back within themselves.
export function SetupBackButton({ label, onClick, disabled, pending }: SetupBackButtonProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-label={t("setupBack.to", { step: label })}
      disabled={disabled || pending}
      onClick={onClick}
      className="-ms-1 inline-flex min-h-6 items-center gap-1 self-start rounded-md px-1 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring disabled:text-faint-foreground"
    >
      {pending ? (
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
      ) : (
        <ChevronLeft aria-hidden className="size-4 rtl:-scale-x-100" />
      )}
      {label}
    </button>
  );
}

export function SetupBack({ disabled = false }: { disabled?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const step = useSessionStore((state) => state.snapshot.step);
  const target = backTarget(step);
  const back = useMutation(backMutation());
  const leave = useMutation(leaveMutation());

  if (!target) return null;
  // The destination is fixed at the click: main's push moves the step before the call returns.
  const goBack = () => {
    const onSuccess = () => void navigate(routeForStep(target.to));
    if (target.to === "authenticated") leave.mutate(undefined, { onSuccess });
    else back.mutate(undefined, { onSuccess });
  };

  return (
    <SetupBackButton
      label={t(target.label)}
      onClick={goBack}
      disabled={disabled}
      pending={back.isPending || leave.isPending}
    />
  );
}
