import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { BackLink } from "@/components/back-link";
import { isBackStep } from "@shared/session/session-machine";
import { routeForStep } from "@/features/session";
import { backTarget } from "../lib/setup-steps";
import { useShownStep } from "../hooks/use-shown-step";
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
  const step = useShownStep();
  const target = step && backTarget(step);
  const arrive = ({ ok }: { ok: boolean }) => {
    if (ok && target) void navigate(routeForStep(target.to));
  };
  const back = useMutation({ ...backMutation(), onSuccess: arrive });
  const leave = useMutation({ ...leaveMutation(), onSuccess: arrive });

  if (!step || !target) return null;
  const goBack = () => (isBackStep(step) ? back.mutate(step) : leave.mutate(step));

  return (
    <SetupBackButton
      label={t(target.label)}
      onClick={goBack}
      disabled={disabled}
      pending={back.isPending || leave.isPending}
    />
  );
}
