import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { isVirtualAudio } from "@shared/sentinel/virtual-audio";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMediaDevices } from "@/features/permissions";
import { chooseMicrophoneMutation } from "../mutations/interview.mutations";
import { devicesQuery } from "../queries/interview.queries";

// Shown when the chosen microphone fails, with the others this computer has.
export function MicrophoneFallback({ onChosen }: { onChosen: () => void }) {
  const { t } = useTranslation("questions");
  const { t: tDesktop } = useTranslation();
  const failedId = useQuery(devicesQuery()).data?.microphoneId;
  const choose = useMutation(chooseMicrophoneMutation());
  const others = useMediaDevices("audioinput", true).filter(
    ({ deviceId, label }) => deviceId !== failedId && !isVirtualAudio(label),
  );

  if (others.length === 0) return null;
  return (
    <NativeSelect
      aria-label={t("voice.useAnother")}
      value=""
      disabled={choose.isPending}
      onChange={(event) => choose.mutate(event.target.value, { onSuccess: onChosen })}
      className="w-full max-w-80 [&>select]:h-10"
    >
      <NativeSelectOption value="" disabled>
        {t("voice.useAnother")}
      </NativeSelectOption>
      {others.map(({ deviceId, label }, index) => (
        <NativeSelectOption key={deviceId} value={deviceId}>
          {label || tDesktop("perm.unnamedDevice", { number: index + 1 })}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
