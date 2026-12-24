import { Lock, UserRoundPen } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { IconTile } from "@/components/icon-tile";
import { Panel } from "@/components/panel";
import { SectionTitle } from "@/components/section-title";
import { CheckProfileAgain, OpenProfileWeb } from "./profile-gate-actions";

export function ProfileGateNote() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-5 short:pt-4">
      <div className="flex flex-1 basis-80 items-start gap-3 text-sm">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-text" />
        <div>
          <p className="font-semibold">{t("profileGate.title")}</p>
          <p className="text-muted-foreground">{t("profileGate.note")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <OpenProfileWeb />
        <CheckProfileAgain />
      </div>
    </div>
  );
}

export function ProfileGateCard() {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <Panel aria-labelledby={titleId} className="flex items-start gap-4 p-7 short:p-5">
      <IconTile icon={UserRoundPen} tone="brand" />
      <div className="min-w-0 flex-1">
        <SectionTitle id={titleId}>{t("profileGate.title")}</SectionTitle>
        <p className="mt-1 text-muted-foreground">{t("profileGate.pageBody")}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <OpenProfileWeb />
          <CheckProfileAgain />
        </div>
      </div>
    </Panel>
  );
}
