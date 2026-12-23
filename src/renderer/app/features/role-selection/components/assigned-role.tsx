import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { assignedSkillsQuery } from "../queries/role.queries";
import { RoleStage } from "./role-stage";

export function AssignedRole({ role, isBusy }: { role: string; isBusy: boolean }) {
  const { t } = useTranslation();
  const titleId = useId();
  const lookup = useQuery(assignedSkillsQuery(role));
  const skills = lookup.data?.kind === "skills" ? lookup.data.skills : [];

  return (
    <RoleStage role={role} skills={skills} titleId={titleId}>
      {skills.length === 0 &&
        (lookup.isFetching ? (
          <Loading label={t("role.assignedSkillsLoading")} className="flex flex-col gap-2">
            <Skeleton className="h-5 w-28 bg-brand/15" />
            <Skeleton className="h-5 w-36 bg-brand/15" />
            <Skeleton className="h-5 w-24 bg-brand/15" />
          </Loading>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <p role="status" className="text-muted-foreground">
              {t("role.assignedSkillsUnavailable")}
            </p>
            {lookup.isError && (
              <Button variant="outline" disabled={isBusy} onClick={() => void lookup.refetch()}>
                {t("role.retry")}
              </Button>
            )}
          </div>
        ))}
    </RoleStage>
  );
}
