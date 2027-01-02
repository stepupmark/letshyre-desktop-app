import { ArrowRight } from "lucide-react";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { cn } from "@/lib/cn";
import { SetupAction } from "./setup-action";

type SetupContinueProps = ComponentProps<typeof SetupAction> & {
  pending?: boolean;
  arrow?: boolean;
};

export function SetupContinue({
  pending = false,
  arrow = true,
  disabled,
  className,
  children,
  ...props
}: SetupContinueProps) {
  const { t } = useTranslation();
  return (
    <SetupAction
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn(
        "group/continue",
        !pending &&
          "disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 aria-disabled:bg-muted aria-disabled:text-muted-foreground",
        className,
      )}
      {...props}
    >
      <Spinner show={pending} />
      {children ?? t("flowSteps.continue")}
      {arrow && (
        <ArrowRight
          aria-hidden
          className="transition-transform duration-200 ease-(--ease-out) motion-safe:group-hover/continue:translate-x-0.75 rtl:-scale-x-100 motion-safe:rtl:group-hover/continue:-translate-x-0.75"
        />
      )}
    </SetupAction>
  );
}
