import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness } from "lucide-react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { currentRoleQuery } from "../queries/role.queries";

export function RoleSummary() {
  const { t } = useTranslation();
  const held = useQuery(currentRoleQuery());
  const profile = useQuery(profileQuery());
  const choice = held.data?.choice;
  const role = choice?.custom ? choice.role : choice ? profile.data?.role : null;
  if (!role) return null;
  return (
    <p className="inline-flex max-w-72 items-center gap-1.5 rounded-[0.5625rem] border bg-subtle px-3 py-1.5 text-[0.78rem] font-medium">
      <BriefcaseBusiness aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="sr-only">{t("role.summary")}</span>
      <span className="truncate">{role}</span>
    </p>
  );
}
