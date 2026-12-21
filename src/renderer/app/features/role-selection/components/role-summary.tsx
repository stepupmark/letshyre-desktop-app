import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness } from "lucide-react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { Badge } from "@/components/ui/badge";
import { currentRoleQuery } from "../queries/role.queries";

export function RoleSummary() {
  const { t } = useTranslation();
  const held = useQuery(currentRoleQuery());
  const profile = useQuery(profileQuery());
  const choice = held.data?.choice;
  const role = choice?.custom ? choice.role : choice ? profile.data?.role : null;
  if (!role) return null;
  return (
    <Badge variant="outline" className="h-8 max-w-72 gap-1.5 px-3 text-sm">
      <BriefcaseBusiness aria-hidden className="text-muted-foreground" />
      <span className="sr-only">{t("role.summary")}</span>
      <span className="truncate">{role}</span>
    </Badge>
  );
}
