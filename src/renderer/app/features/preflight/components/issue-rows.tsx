import { AppWindow, LoaderCircle, type LucideIcon } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { CheckDraw, useLeavingProps } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, fadeRise, spring } from "@/lib/motion";
import type { AppIssue } from "../lib/build-issues";
import { outcomeText, reasonText } from "../lib/issue-copy";
import type { RowState } from "../hooks/use-close-apps";

type RowProps = {
  icon: LucideIcon;
  title: string;
  detail: ReactNode;
  action?: ReactNode;
  note?: ReactNode;
  tone?: "default" | "muted";
};

// Rows share the panel's columns through subgrid, so every action lines up. They come in one
// after another like a checklist being read; one that is dealt with fades and the rest close up.
export function IssueRow({ icon: Icon, title, detail, action, note, tone = "default" }: RowProps) {
  const leaving = useLeavingProps();
  return (
    <m.li
      layout="position"
      variants={fadeRise}
      exit={{ opacity: 0, transition: { duration: duration.base } }}
      transition={spring}
      {...leaving}
      className="col-span-3 grid grid-cols-subgrid items-center gap-y-1 border-t px-5 py-4 transition-colors first:border-t-0 has-[button:focus-visible]:bg-muted/60"
    >
      <span
        className={cn(
          "flex size-9 items-center justify-center self-start rounded-lg border",
          note && "row-span-2",
          tone === "muted" ? "bg-muted text-muted-foreground" : "bg-card text-foreground",
        )}
      >
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="truncate font-medium" title={title}>
          {title}
        </p>
        <p className="text-sm text-pretty text-muted-foreground">{detail}</p>
      </div>
      <div className="flex justify-end">{action}</div>
      {note && <p className="col-span-2 text-sm text-pretty text-warning">{note}</p>}
    </m.li>
  );
}

export function AppRow({
  app,
  why,
  state,
  disabled,
  onClose,
}: {
  app: AppIssue;
  why: string | null;
  state: RowState | undefined;
  disabled: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const failure = state?.status === "done" ? outcomeText(t, state.outcome, app.name) : null;

  const action =
    state?.status === "closing" ? (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground" role="status">
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
        {t("preflightResults.closing")}
      </span>
    ) : state?.status === "done" && !failure ? (
      <span className="flex items-center gap-1.5 text-sm font-medium text-success" role="status">
        <CheckDraw className="size-4" />
        {t("preflightResults.closed")}
      </span>
    ) : (
      <Button
        size="sm"
        variant="outline"
        disabled={disabled}
        aria-label={t("preflightResults.closeApp", { name: app.name })}
        onClick={onClose}
      >
        {t("preflightResults.close")}
      </Button>
    );

  return (
    <IssueRow
      icon={AppWindow}
      title={app.name}
      detail={
        <>
          {reasonText(t, app.reasons)}
          {why && <span className="block">{why}</span>}
        </>
      }
      action={action}
      note={failure}
    />
  );
}
