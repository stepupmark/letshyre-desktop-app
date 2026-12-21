import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InterviewRules } from "@shared/setup/setup.schema";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RuleList, STRIKE_RULES, WARNING_RULES } from "./rule-parts";

export function RulesDialog({ limits }: { limits: InterviewRules | undefined }) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="link"
            className="group/rules h-auto shrink-0 gap-1 p-0 text-[0.78rem] font-medium text-primary"
          />
        }
      >
        {t("rules.fullRules")}
        <ChevronRight
          aria-hidden
          className="size-3.5 transition-transform duration-200 group-hover/rules:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover/rules:-translate-x-0.5"
        />
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("rules.fullRulesTitle")}</DialogTitle>
          <DialogDescription>{t("rules.intro")}</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[60vh] flex-col gap-5 overflow-y-auto">
          <RuleList
            title={t("rules.strikesTitle")}
            tone="strike"
            items={STRIKE_RULES.map((rule) => ({ ...rule, text: t(`rules.strikes.${rule.key}`) }))}
          />
          <RuleList
            title={t("rules.warningsTitle")}
            tone="warning"
            items={WARNING_RULES.map((rule) => ({
              ...rule,
              text: t(`rules.warnings.${rule.key}`),
            }))}
          />
          <ul className="flex flex-col gap-2 rounded-lg border bg-muted px-4 py-3 text-sm text-pretty text-muted-foreground">
            {limits ? (
              <>
                <li>{t("rules.limits.strikes", { max: limits.strikes })}</li>
                <li>{t("rules.limits.held", { seconds: limits.heldSeconds })}</li>
                <li>
                  {t("rules.limits.face", { inARow: limits.faceInARow, total: limits.faceTotal })}
                </li>
                <li>{t("rules.limits.network", { max: limits.disconnects })}</li>
              </>
            ) : (
              <li>{t("rules.limitsLater")}</li>
            )}
          </ul>
        </div>
        <DialogFooter>
          <DialogClose render={<Button />}>{t("rules.close")}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
