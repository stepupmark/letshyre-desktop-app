import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useDeviceCheck } from "../hooks/useDeviceCheck";
import { invoke } from "@/lib/ipc-client";
import { DeviceRow } from "./DeviceRow";
import { ScreenAccessRow } from "./ScreenAccessRow";
import { PageTitle } from "@/components/ui/page-title";

export function PermissionsScreen() {
  const { t } = useTranslation();
  const camera = useDeviceCheck("camera");
  const microphone = useDeviceCheck("microphone");
  const { advance, refusalKey, isPending } = useAdvance("identity");
  const screen = useQuery({
    queryKey: ["permissions", "screen"],
    queryFn: () => invoke("permissions.screen"),
  });
  const screenReady = screen.data ? !screen.data.required || screen.data.granted : false;
  const isReady =
    camera.state.status === "allowed" && microphone.state.status === "allowed" && screenReady;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <PageTitle>{t("perm.title")}</PageTitle>
        <p className="text-muted-foreground">{t("perm.sub")}</p>
      </div>
      <ul className="flex flex-col gap-3">
        <DeviceRow kind="camera" state={camera.state} onRequest={() => void camera.request()} />
        <DeviceRow
          kind="microphone"
          state={microphone.state}
          onRequest={() => void microphone.request()}
        />
        <ScreenAccessRow access={screen} />
      </ul>
      {isReady && (
        <p role="status" className="text-sm text-primary">
          {t("perm.allGranted")}
        </p>
      )}
      {refusalKey && <Alert>{t(refusalKey)}</Alert>}
      <div className="flex justify-end">
        <Button disabled={!isReady || isPending} onClick={() => advance()}>
          {isPending ? t("perm.starting") : t("languageSelection.continue")}
        </Button>
      </div>
    </div>
  );
}
