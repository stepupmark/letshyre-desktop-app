import { useMutation } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Spinner } from "@/components/motion";
import { useBackShortcut } from "@/lib/use-back-shortcut";
import { isBackStep } from "@shared/session/session-machine";
import { routeForStep, useSessionResync } from "@/features/session";
import { backTarget } from "../lib/setup-steps";
import { SetupAction } from "./setup-action";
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
  const button = useRef<HTMLButtonElement>(null);
  useBackShortcut(button, onClick, Boolean(disabled || pending));
  return (
    <SetupAction
      ref={button}
      variant="outline"
      aria-label={t("setupBack.to", { step: label })}
      aria-keyshortcuts="Alt+ArrowLeft"
      disabled={disabled || pending}
      onClick={onClick}
      className="group/back cramped:px-3"
    >
      {pending ? (
        <Spinner show />
      ) : (
        <ArrowLeft
          aria-hidden
          className="text-muted-foreground transition-transform duration-200 ease-(--ease-out) motion-safe:group-hover/back:-translate-x-0.75 rtl:-scale-x-100 motion-safe:rtl:group-hover/back:translate-x-0.75"
        />
      )}
      {/* A cramped window keeps the footer on one row; the aria-label still names it. */}
      <span className="cramped:hidden">{t("setupBack.short")}</span>
    </SetupAction>
  );
}

export function SetupBack({ disabled = false }: { disabled?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const step = useShownStep();
  const target = step && backTarget(step);
  const resync = useSessionResync();
  const arrive = ({ ok }: { ok: boolean }) => {
    if (ok && target) void navigate(routeForStep(target.to), { replace: true });
    else void resync();
  };
  const onError = () => void resync();
  const back = useMutation({ ...backMutation(), onSuccess: arrive, onError });
  const leave = useMutation({ ...leaveMutation(), onSuccess: arrive, onError });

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
