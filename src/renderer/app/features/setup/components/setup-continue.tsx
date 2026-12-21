import { ArrowRight } from "lucide-react";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/motion";
import { cn } from "@/lib/cn";

type SetupContinueProps = ComponentProps<typeof Button> & { pending?: boolean; arrow?: boolean };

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
    <Button
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn("group/continue", className)}
      {...props}
    >
      <Spinner show={pending} />
      {children ?? t("flowSteps.continue")}
      {arrow && (
        <ArrowRight
          aria-hidden
          className="transition-transform duration-(--duration-fast) motion-safe:group-hover/continue:translate-x-0.5 rtl:-scale-x-100 motion-safe:rtl:group-hover/continue:-translate-x-0.5"
        />
      )}
    </Button>
  );
}
