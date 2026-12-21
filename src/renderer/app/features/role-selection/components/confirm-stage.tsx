import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { assignedSkillsQuery } from "../queries/role.queries";

export function ConfirmStage({
  role,
  isBusy,
  confirmed,
}: {
  role: string;
  isBusy: boolean;
  confirmed: boolean;
}) {
  const { t } = useTranslation();
  const roleId = useId();
  const lookup = useQuery(assignedSkillsQuery(role));
  const skills = lookup.data?.kind === "skills" ? lookup.data.skills : [];

  return (
    <section
      aria-labelledby={roleId}
      className={cn(
        "rounded-xl border bg-subtle p-6 transition-[background-color,border-color] duration-260 ease-(--ease-out)",
        confirmed && "border-primary/40 bg-card",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{t("role.assignedRole")}</p>
          <h2 id={roleId} className="mt-1 text-xl font-semibold tracking-[-0.022em] wrap-anywhere">
            {role}
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full transition-colors",
              confirmed ? "bg-success" : "bg-faint-foreground",
            )}
          />
          {confirmed ? t("role.selected") : t("role.fromProfile")}
        </span>
      </div>
      <div aria-hidden className="my-5 h-px bg-border" />
      <p className="mb-3 text-[0.78rem] text-muted-foreground">{t("role.focusLead")}</p>
      {skills.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {skills.map((skill, index) => (
            <li
              key={skill}
              style={{ animationDelay: `${index * 38}ms` }}
              className="inline-flex animate-item-reveal items-center rounded-lg border bg-card px-3 py-1.5 text-[0.78rem] font-medium wrap-anywhere"
            >
              {skill}
            </li>
          ))}
        </ul>
      ) : lookup.isFetching ? (
        <Loading label={t("role.assignedSkillsLoading")} className="flex flex-wrap gap-2">
          <Skeleton className="h-8 w-28 rounded-lg" />
          <Skeleton className="h-8 w-36 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </Loading>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <p role="status" className="text-muted-foreground">
            {t("role.assignedSkillsUnavailable")}
          </p>
          {lookup.isError && (
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void lookup.refetch()}
            >
              {t("role.retry")}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
