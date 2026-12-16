import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { BackLink } from "@/components/back-link";
import { routeForStep, useSessionStore } from "@/features/session";
import { backTarget } from "../lib/setup-steps";
import { backMutation, leaveMutation } from "../mutations/setup.mutations";

type SetupBackButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pending?: boolean;
};

export function SetupBackButton({ label, onClick, disabled, pending }: SetupBackButtonProps) {
  const { t } = useTranslation();
  return (
    <BackLink
      label={label}
      name={t("setupBack.to", { step: label })}
      onBack={onClick}
      disabled={disabled}
      pending={pending}
    />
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
