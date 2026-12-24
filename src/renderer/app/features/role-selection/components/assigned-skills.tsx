import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { assignedSkillsQuery } from "../queries/role.queries";

export function AssignedSkills({ role, isBusy }: { role: string; isBusy: boolean }) {
  const { t } = useTranslation();
  const lookup = useQuery(assignedSkillsQuery(role));
  const skills = lookup.data?.kind === "skills" ? lookup.data.skills : [];

  return (
    <div className="mt-4.5 border-t pt-4.5 text-sm short:mt-3 short:pt-3">
      {skills.length > 0 ? (
        <>
          <p className="font-medium">{t("role.askedAbout")}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <li key={skill} className="rounded-lg border px-3.5 py-1.5 wrap-anywhere">
                {skill}
              </li>
            ))}
          </ul>
        </>
      ) : lookup.isFetching ? (
        <Loading label={t("role.assignedSkillsLoading")} className="flex gap-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-8 w-20" />
        </Loading>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-muted-foreground">
            {t("role.assignedSkillsUnavailable")}
          </p>
          {lookup.isError && (
            <Button variant="outline" disabled={isBusy} onClick={() => void lookup.refetch()}>
              {t("role.retry")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
