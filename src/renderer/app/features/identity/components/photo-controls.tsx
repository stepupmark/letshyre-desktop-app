import { Camera, RotateCcw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

type PhotoControlsProps = {
  stage: "live" | "counting" | "taken";
  disabled: boolean;
  onCapture: () => void;
  onCancel: () => void;
  onRetake: () => void;
};

export function PhotoControls({
  stage,
  disabled,
  onCapture,
  onCancel,
  onRetake,
}: PhotoControlsProps) {
  const { t } = useTranslation();
  const [Icon, label, press] =
    stage === "live"
      ? ([Camera, "identity.capturePhoto", onCapture] as const)
      : stage === "counting"
        ? ([X, "identity.cancelCountdown", onCancel] as const)
        : ([RotateCcw, "identity.retakePhoto", onRetake] as const);
  return (
    <div className="flex justify-center border-t px-4 py-3.5 short:py-2.5">
      <Button
        focusableWhenDisabled
        disabled={disabled}
        variant={stage === "live" ? "default" : "outline"}
        aria-keyshortcuts={stage === "live" ? "Space" : undefined}
        className="h-12 min-w-48 press gap-2.5 px-6 text-base aria-disabled:pointer-events-none aria-disabled:opacity-60 short:h-11 [&_svg]:size-5"
        onClick={press}
      >
        <Icon aria-hidden />
        {t(label)}
      </Button>
    </div>
  );
}
