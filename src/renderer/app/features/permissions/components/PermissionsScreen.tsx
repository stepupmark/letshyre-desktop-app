import { useTranslation } from "react-i18next";
import { useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useDeviceCheck } from "../hooks/useDeviceCheck";
import { DeviceRow } from "./DeviceRow";

export function PermissionsScreen() {
  const { t } = useTranslation();
  const camera = useDeviceCheck("camera");
  const microphone = useDeviceCheck("microphone");
  const { advance, refusalKey, isPending } = useAdvance("identity");
  const isReady = camera.state.status === "allowed" && microphone.state.status === "allowed";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t("perm.title")}</h1>
        <p className="text-muted-foreground">{t("perm.sub")}</p>
      </div>
      <ul className="flex flex-col gap-3">
        <DeviceRow kind="camera" state={camera.state} onRequest={() => void camera.request()} />
        <DeviceRow
          kind="microphone"
          state={microphone.state}
          onRequest={() => void microphone.request()}
        />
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
