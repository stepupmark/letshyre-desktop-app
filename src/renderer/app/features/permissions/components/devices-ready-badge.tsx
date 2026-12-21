import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { screenAccessQuery } from "../queries/permissions.queries";
import { useDevicesStore } from "../stores/devices.store";

// Shown after the permissions step, from the devices that passed it.
export function DevicesReadyBadge() {
  const { t } = useTranslation();
  const isReady = useDevicesStore((state) => Boolean(state.cameraId && state.microphoneId));
  const screen = useQuery(screenAccessQuery());
  const screenReady = screen.data ? !screen.data.required || screen.data.granted : false;
  if (!isReady || !screenReady) return null;
  return (
    <Badge
      variant="outline"
      role="status"
      aria-label={t("perm.devicesReady")}
      className="me-1 h-7 gap-1.5 px-2.5 text-muted-foreground"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-success" />
      <span aria-hidden>{t("perm.devicesReadyShort")}</span>
    </Badge>
  );
}
