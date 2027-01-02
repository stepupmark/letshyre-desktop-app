import { CameraOff, Check, CircleAlert, MoveLeft, MoveRight, ScanFace } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { DevicePicker } from "@/features/permissions";
import { StateHeader } from "./state-header";

const GUIDES = {
  failed: { icon: CameraOff, tone: "danger", text: "identity.cameraOff" },
  noFace: { icon: CircleAlert, tone: "warning", text: "identity.framing.noFace" },
  multipleFaces: { icon: CircleAlert, tone: "warning", text: "identity.framing.multipleFaces" },
  tooFar: { icon: CircleAlert, tone: "warning", text: "identity.framing.tooFar" },
  offCentre: { icon: CircleAlert, tone: "warning", text: "identity.framing.offCentre" },
  tooDark: { icon: CircleAlert, tone: "warning", text: "identity.framing.tooDark" },
  turnLeft: { icon: MoveLeft, tone: "neutral", text: "identity.turnLeft" },
  turnRight: { icon: MoveRight, tone: "neutral", text: "identity.turnRight" },
  straight: { icon: ScanFace, tone: "neutral", text: "identity.faceInFrame" },
  ready: { icon: Check, tone: "success", text: "identity.readyToCapture" },
  counting: { icon: ScanFace, tone: "success", text: "identity.holdStill" },
  taken: { icon: Check, tone: "success", text: "identity.photoTaken" },
} as const;

export type PhotoGuide = keyof typeof GUIDES | "starting";

export function PhotoStatus({ guide }: { guide: PhotoGuide }) {
  const { t } = useTranslation();
  if (guide === "starting") {
    return <StateHeader tone="neutral" mark={<Spinner show />} text={t("identity.starting")} />;
  }
  const { icon: Icon, tone, text } = GUIDES[guide];
  return (
    <StateHeader tone={tone} mark={<Icon aria-hidden />} text={t(text)}>
      {guide !== "taken" && guide !== "counting" && (
        <div className="max-w-60 min-w-0">
          <DevicePicker kind="camera" showSingle={false} />
        </div>
      )}
    </StateHeader>
  );
}
