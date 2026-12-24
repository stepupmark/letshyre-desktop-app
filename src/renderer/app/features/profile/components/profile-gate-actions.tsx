import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { openProfileWebMutation } from "../mutations/profile.mutations";
import { profileQuery } from "../queries/profile.queries";

type OpenProfileWebProps = { label?: string; variant?: "default" | "outline" };

export function OpenProfileWeb({ label, variant = "default" }: OpenProfileWebProps) {
  const { t } = useTranslation();
  const open = useMutation(openProfileWebMutation());
  return (
    <Button
      variant={variant}
      className="h-10 px-4"
      disabled={open.isPending}
      onClick={() => open.mutate()}
    >
      {label ?? t("profileGate.open")}
      <ExternalLink aria-hidden />
    </Button>
  );
}

export function CheckProfileAgain() {
  const { t } = useTranslation();
  const profile = useQuery(profileQuery());
  const [checked, setChecked] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        className="h-10 px-4"
        disabled={profile.isFetching}
        onClick={() => void profile.refetch().then(() => setChecked(true))}
      >
        <Spinner show={profile.isFetching} />
        {t(profile.isFetching ? "profileGate.checking" : "profileGate.checkAgain")}
      </Button>
      <p role="status" className="basis-full text-sm text-muted-foreground empty:hidden">
        {checked && !profile.isFetching && !profile.isError && t("profileGate.stillIncomplete")}
      </p>
    </>
  );
}
