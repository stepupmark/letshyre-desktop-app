import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { DisplayMenu } from "@/features/display";
import type { IndicatorStageId } from "../lib/setup-steps";
import { HelpDialog } from "./help-dialog";
import { StepCounter } from "./step-counter";

type SetupHeaderProps = {
  current: IndicatorStageId | null;
  status?: ReactNode;
  onExit: () => void;
};

// Takes the place of the account bar in setup; leaving goes through Exit setup.
export function SetupHeader({ current, status, onExit }: SetupHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="border-b bg-card [view-transition-name:setup-header]">
      <div className="mx-auto flex h-14 max-w-account items-center gap-4 px-4 sm:px-8 short:h-12">
        <div className="flex shrink-0 items-center gap-3">
          <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto" />
          <span aria-hidden className="hidden h-5 w-px bg-border lg:block" />
          <span className="hidden text-sm font-medium lg:inline">{t("setupHeader.title")}</span>
          {current && (
            <>
              <span aria-hidden className="h-5 w-px bg-border" />
              <StepCounter current={current} />
            </>
          )}
        </div>
        <span className="flex-1" />
        <div className="flex shrink-0 items-center gap-1">
          {status}
          <HelpDialog />
          <DisplayMenu compact />
          <Button
            variant="ghost"
            size="sm"
            aria-label={t("setupHeader.exit")}
            className="text-muted-foreground hover:text-foreground"
            onClick={onExit}
          >
            <LogOut aria-hidden className="rtl:-scale-x-100" />
            <span className="hidden xl:inline">{t("setupHeader.exit")}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
