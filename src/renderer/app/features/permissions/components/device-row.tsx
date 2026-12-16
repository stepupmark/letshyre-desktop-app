import { Camera, Check, LoaderCircle, Mic, type LucideIcon } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { DoneMark } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut, pop } from "@/lib/motion";
import type { DeviceKind, DeviceState } from "../hooks/use-device-check";

const COPY = {
  camera: { icon: Camera, name: "perm.cameraName", desc: "perm.cameraDesc" },
  microphone: { icon: Mic, name: "perm.micName", desc: "perm.micDesc" },
} as const;

type PermissionRowProps = {
  icon: LucideIcon;
  name: string;
  desc: string;
  state: ReactNode;
  // Changes when the state does, so the new one fades over the old.
  stateKey?: string;
  note?: ReactNode;
  done?: boolean;
};

export function PermissionRow({
  icon: Icon,
  name,
  desc,
  state,
  stateKey = "state",
  note,
  done = false,
}: PermissionRowProps) {
  return (
    <li className="flex flex-col gap-2 border-t py-4 first:border-t-0">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg border bg-card transition-colors duration-(--duration-base)",
            done && "border-transparent bg-success-muted text-success",
          )}
        >
          <Icon aria-hidden className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="font-medium">{name}</p>
          <p className="text-sm text-pretty text-muted-foreground">{desc}</p>
        </div>
        <div className="shrink-0">
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={stateKey}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: duration.fast } }}
              transition={{ duration: duration.base, ease: easeOut }}
            >
              {state}
            </m.div>
          </AnimatePresence>
        </div>
      </div>
      {note}
    </li>
  );
}

// Plays only when access is granted on this visit; access from earlier just shows.
export function AllowedMark({ quiet = false }: { quiet?: boolean }) {
  const { t } = useTranslation();
  if (quiet) {
    return (
      <span className="flex items-center gap-1.5 text-sm font-medium text-success">
        <span
          aria-hidden
          className="grid size-4 shrink-0 place-items-center rounded-full bg-success text-card"
        >
          <Check className="size-3" strokeWidth={3} />
        </span>
        {t("perm.allowedShort")}
      </span>
    );
  }
  return (
    <m.span
      variants={pop}
      initial="hidden"
      animate="shown"
      className="flex items-center gap-1.5 text-sm font-medium text-success"
    >
      <DoneMark className="size-4" />
      {t("perm.allowedShort")}
    </m.span>
  );
}

type DeviceRowProps = { kind: DeviceKind; state: DeviceState; onRequest: () => void };

export function DeviceRow({ kind, state, onRequest }: DeviceRowProps) {
  const { t } = useTranslation();
  const copy = COPY[kind];
  const label = t(copy.name);
  const [wasAllowed] = useState(state.status === "allowed");

  const status =
    state.status === "allowed" ? (
      <AllowedMark quiet={wasAllowed} />
    ) : state.status === "requesting" ? (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
        {t("perm.requesting")}
      </span>
    ) : state.status === "denied" ? (
      <Button size="sm" variant="outline" onClick={onRequest}>
        {t("perm.tryAgain")}
      </Button>
    ) : (
      <span className="text-sm text-muted-foreground">{t("perm.notYet")}</span>
    );

  return (
    <PermissionRow
      icon={copy.icon}
      name={label}
      desc={t(copy.desc)}
      state={status}
      stateKey={state.status}
      done={state.status === "allowed"}
      note={
        state.status === "denied" && (
          <p role="alert" className="ps-12 text-sm text-pretty text-destructive">
            {t(state.errorKey, { label })}
          </p>
        )
      }
    />
  );
}
