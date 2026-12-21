import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { SectionTitle } from "@/components/section-title";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { assignedSkillsQuery } from "../queries/role.queries";

export function ConfirmStage({ role, isBusy }: { role: string; isBusy: boolean }) {
  const { t } = useTranslation();
  const roleId = useId();
  const skillsId = useId();
  const lookup = useQuery(assignedSkillsQuery(role));
  const skills = lookup.data?.kind === "skills" ? lookup.data.skills : [];

  return (
    <section aria-labelledby={roleId} className="rounded-xl border bg-card">
      <header className="flex items-center gap-4 border-b px-6 py-5">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand-muted text-brand-text"
        >
          <BriefcaseBusiness className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm text-muted-foreground">{t("role.assignedRole")}</p>
          <SectionTitle id={roleId} className="wrap-anywhere">
            {role}
          </SectionTitle>
        </div>
      </header>
      <section aria-labelledby={skillsId} className="flex flex-col gap-3 px-6 py-5">
        <SectionTitle as="h3" id={skillsId} size="label">
          {t("role.assignedSkillsTitle")}
        </SectionTitle>
        {skills.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <li key={skill}>
                <Badge variant="outline" className="h-7 px-2.5 text-sm font-normal wrap-anywhere">
                  {skill}
                </Badge>
              </li>
            ))}
          </ul>
        ) : lookup.isFetching ? (
          <Loading label={t("role.assignedSkillsLoading")} className="flex flex-wrap gap-2">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-7 w-32 rounded-full" />
            <Skeleton className="h-7 w-20 rounded-full" />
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
    </section>
  );
}
