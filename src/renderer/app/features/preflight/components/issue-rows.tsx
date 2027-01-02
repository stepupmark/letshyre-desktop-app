import { LoaderCircle } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FactRow } from "@/components/fact-row";
import { Button } from "@/components/ui/button";
import { CheckDraw, useLeavingProps } from "@/components/motion";
import { duration, spring } from "@/lib/motion";
import type { AppIssue } from "../lib/build-issues";
import { outcomeText, reasonText } from "../lib/issue-copy";
import type { RowState } from "../hooks/use-close-apps";
import { AppIcon } from "./app-icon";

type RowProps = {
  icon: ReactNode;
  title: string;
  detail: string;
  action?: ReactNode;
  note?: string | null;
};

export function IssueRow({ icon, title, detail, action, note }: RowProps) {
  const leaving = useLeavingProps();
  return (
    <m.li
      layout="position"
      exit={{ opacity: 0, transition: { duration: duration.base } }}
      transition={spring}
      {...leaving}
      className="border-t first:border-t-0"
    >
      <FactRow icon={icon} label={title} end={action}>
        {detail}
        {note && (
          <p role="status" className="mt-1 text-warning">
            {note}
          </p>
        )}
      </FactRow>
    </m.li>
  );
}

type AppRowProps = {
  app: AppIssue;
  state: RowState | undefined;
  disabled: boolean;
  onClose: () => void;
};

export function AppRow({ app, state, disabled, onClose }: AppRowProps) {
  const { t } = useTranslation();
  const failure = state?.status === "done" ? outcomeText(t, state.outcome, app.name) : null;

  const action =
    state?.status === "closing" ? (
      <span className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
        {t("preflightResults.closing")}
      </span>
    ) : state?.status === "done" && !failure ? (
      <span className="flex items-center gap-2 text-sm font-medium text-success" role="status">
        <CheckDraw className="size-4" />
        {t("preflightResults.closed")}
      </span>
    ) : (
      <Button
        variant="outline"
        className="h-8.5 px-3.5"
        disabled={disabled}
        aria-label={t("preflightResults.closeApp", { name: app.name })}
        onClick={onClose}
      >
        {t("preflightResults.close")}
      </Button>
    );

  return (
    <IssueRow
      icon={<AppIcon app={app} />}
      title={app.name}
      detail={reasonText(t, app.reasons)}
      action={action}
      note={failure}
    />
  );
}
