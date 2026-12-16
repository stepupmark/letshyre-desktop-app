import {
  AppWindow,
  CircleHelp,
  LoaderCircle,
  MonitorX,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import type { Verdict } from "@shared/policy/scan.schema";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CheckDraw, useLeavingProps } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, fadeRise, spring, stagger } from "@/lib/motion";
import type { AppIssue, ManualIssue } from "../lib/build-issues";
import { CHECK_COPY } from "../lib/check-copy";
import { manualText, outcomeText, reasonText, unverifiedText } from "../lib/issue-copy";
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
function Row({ icon: Icon, title, detail, action, note, tone = "default" }: RowProps) {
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

function AppRow({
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
    <Row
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

function ConfirmClose({
  apps,
  onCancel,
  onConfirm,
}: {
  apps: readonly AppIssue[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const count = apps.length;
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={count > 0} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent initialFocus={cancel}>
        <DialogTitle>{t("preflightResults.killConfirmTitle", { count })}</DialogTitle>
        <DialogDescription>{t("preflightResults.killConfirmBody", { count })}</DialogDescription>
        {count > 1 && (
          <ul className="flex flex-col gap-1 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
            {apps.map((app) => (
              <li key={app.key} className="truncate">
                {app.name}
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-3">
          <Button ref={cancel} variant="outline" onClick={onCancel}>
            {t("preflightResults.killConfirmCancel")}
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            {t("preflightResults.killConfirmAction", { count })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type IssuePanelProps = {
  apps: readonly AppIssue[];
  manual: readonly ManualIssue[];
  unverified: readonly Verdict[];
  rows: Record<string, RowState>;
  isClosing: boolean;
  onClose: (apps: readonly AppIssue[]) => void;
  heading?: string;
  className?: string;
};

export function IssuePanel({
  apps,
  manual,
  unverified,
  rows,
  isClosing,
  onClose,
  heading,
  className,
}: IssuePanelProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const [confirming, setConfirming] = useState<readonly AppIssue[]>([]);
  const open = apps.filter((app) => rows[app.key]?.status !== "closing");
  const total = apps.length + manual.length + unverified.length;
  // Why a kind of app has to close is said once, on the first app of that kind.
  const explained = new Set<string>();
  const whyFor = (app: AppIssue) => {
    const reason = app.reasons.find((each) => each.kind === "check");
    if (reason?.kind !== "check" || explained.has(reason.check)) return null;
    explained.add(reason.check);
    return t(CHECK_COPY[reason.check].why);
  };

  return (
    <section
      className={cn("rounded-xl border bg-card", className)}
      aria-labelledby={heading ? headingId : undefined}
    >
      {heading && (
        <header className="flex min-h-14 items-center justify-between gap-4 border-b px-5 py-2">
          <SectionTitle id={headingId} size="label" className="flex items-baseline gap-2">
            {heading}
            <span className="font-normal text-muted-foreground tabular-nums">{total}</span>
          </SectionTitle>
          {apps.length > 1 && (
            <Button
              size="sm"
              disabled={isClosing || open.length === 0}
              onClick={() => setConfirming(open)}
            >
              {t("preflightResults.closeAll", { count: open.length })}
            </Button>
          )}
        </header>
      )}
      <m.ul
        variants={stagger(0.06)}
        initial="hidden"
        animate="shown"
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4"
      >
        <AnimatePresence>
          {apps.map((app) => (
            <AppRow
              key={app.key}
              app={app}
              why={whyFor(app)}
              state={rows[app.key]}
              disabled={isClosing}
              onClose={() => setConfirming([app])}
            />
          ))}
          {manual.map((issue) => {
            const { title, detail } = manualText(t, issue);
            const icon = issue.kind === "display" ? MonitorX : ShieldAlert;
            return <Row key={issue.key} icon={icon} title={title} detail={detail} />;
          })}
          {unverified.map((verdict) => (
            <Row
              key={`unverified:${verdict.id}`}
              icon={CircleHelp}
              tone="muted"
              title={t(CHECK_COPY[verdict.id].title)}
              detail={unverifiedText(t, verdict)}
            />
          ))}
        </AnimatePresence>
      </m.ul>
      <ConfirmClose
        apps={confirming}
        onCancel={() => setConfirming([])}
        onConfirm={() => {
          onClose(confirming);
          setConfirming([]);
        }}
      />
    </section>
  );
}
