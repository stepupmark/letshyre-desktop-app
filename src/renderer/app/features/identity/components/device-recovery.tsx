import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { leaveMutation } from "@/features/setup";
import { Button } from "@/components/ui/button";

const GONE = new Set(["perm.errorNoDevice", "identity.cameraLost", "identity.micLost"]);

// A device that disappeared since the permissions step needs that step again.
export function DeviceRecovery({ errorKey }: { errorKey: string | null }) {
  const { t } = useTranslation();
  const leave = useMutation(leaveMutation());
  if (!errorKey || !GONE.has(errorKey)) return null;
  return (
    <Button variant="outline" disabled={leave.isPending} onClick={() => leave.mutate()}>
      {t("identity.checkDevicesAgain")}
    </Button>
  );
}
