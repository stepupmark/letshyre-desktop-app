import { useMutation } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { routeForStep } from "@/features/session";
import { backMutation } from "@/features/setup";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/motion";

const GONE = new Set(["perm.errorNoDevice", "identity.cameraLost", "identity.micLost"]);

// A device that disappeared since the permissions step needs that step again, not a trip home.
export function DeviceRecovery({
  errorKey,
  variant = "outline",
}: {
  errorKey: string | null;
  variant?: ComponentProps<typeof Button>["variant"];
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const back = useMutation(backMutation());
  if (!errorKey || !GONE.has(errorKey)) return null;
  return (
    <Button
      variant={variant}
      disabled={back.isPending}
      className="self-start"
      onClick={() =>
        back.mutate("identity", {
          onSuccess: ({ ok }) => {
            if (ok) void navigate(routeForStep("permissions"));
          },
        })
      }
    >
      <Spinner show={back.isPending} />
      {t("identity.checkDevicesAgain")}
    </Button>
  );
}
