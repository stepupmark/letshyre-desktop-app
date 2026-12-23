import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { OpeningRoom } from "@/components/opening-room";

// The stage spreads over the window once main has accepted the start. The interview window
// opens on top of it and this one closes.
export function SetupDoor() {
  const { t } = useTranslation("common");
  const { t: tInterview } = useTranslation("interview");
  return createPortal(
    <div className="fixed inset-0 z-50 animate-door-open overflow-hidden bg-surface-tint">
      <OpeningRoom
        arrive
        title={t("initialLoading.heading")}
        note={tInterview("preStart.preparing")}
      />
    </div>,
    document.body,
  );
}
