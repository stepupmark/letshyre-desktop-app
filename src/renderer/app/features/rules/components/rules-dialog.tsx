import { useTranslation } from "react-i18next";
import type { InterviewRules } from "@shared/setup/setup.schema";
import { FEED_HOLD_MS, FRAME_GAP_MS } from "@shared/vision/feed-watch";
import { SectionTitle } from "@/components/section-title";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const STRIKES = ["window", "people", "devices", "screens", "camera"] as const;
const WARNINGS = ["faceFrame", "lighting", "cameraPause"] as const;
const CAMERA_LIMITS = { dark: FEED_HOLD_MS / 1000, off: FRAME_GAP_MS / 1000 };

function Rules({ title, items }: { title: string; items: string[] }) {
  return (
    <section>
      <SectionTitle size="label">{title}</SectionTitle>
      <ul className="mt-2 flex list-disc flex-col gap-1.5 ps-5 text-sm text-muted-foreground marker:text-faint-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export function RulesDialog({ limits }: { limits: InterviewRules | undefined }) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="link" className="h-auto p-0" />}>
        {t("rules.fullRules")}
      </DialogTrigger>
      <DialogContent className="gap-0 p-8 text-base sm:max-w-lg short:p-6">
        <DialogTitle className="text-section font-semibold">
          {t("rules.fullRulesTitle")}
        </DialogTitle>
        <DialogDescription className="mt-2 text-base">{t("rules.intro")}</DialogDescription>
        <div className="mt-6 flex max-h-[55vh] flex-col gap-6 overflow-y-auto short:mt-4">
          <Rules
            title={t("rules.strikesTitle")}
            items={STRIKES.map((key) => t(`rules.strikeList.${key}`, CAMERA_LIMITS))}
          />
          <Rules title={t("rules.endsTitle")} items={[t("rules.endsNote")]} />
          <Rules
            title={t("rules.warningsTitle")}
            items={WARNINGS.map((key) => t(`rules.warnings.${key}`, CAMERA_LIMITS))}
          />
          <Rules
            title={t("rules.limitsTitle")}
            items={
              limits
                ? [
                    t("rules.limits.strikes", { max: limits.strikes }),
                    t("rules.limits.held", { seconds: limits.heldSeconds }),
                    t("rules.limits.face", {
                      inARow: limits.faceInARow,
                      total: limits.faceTotal,
                    }),
                    t("rules.limits.network", { max: limits.disconnects }),
                  ]
                : [t("rules.limitsLater")]
            }
          />
        </div>
        <div className="mt-8 flex justify-end short:mt-6">
          <DialogClose render={<Button className="h-10 px-5" />}>{t("rules.close")}</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
