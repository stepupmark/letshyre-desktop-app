import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/motion";

export function SetupContinue({
  pending = false,
  disabled,
  children,
  ...props
}: ComponentProps<typeof Button> & { pending?: boolean }) {
  const { t } = useTranslation();
  return (
    <Button disabled={disabled || pending} aria-busy={pending || undefined} {...props}>
      <Spinner show={pending} />
      {children ?? t("flowSteps.continue")}
    </Button>
  );
}
