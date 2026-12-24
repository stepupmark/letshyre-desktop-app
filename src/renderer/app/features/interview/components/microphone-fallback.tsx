import { useMutation, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { isVirtualAudio } from "@shared/sentinel/virtual-audio";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMediaDevices } from "@/features/permissions";
import { chooseMicrophoneMutation } from "../mutations/interview.mutations";
import { devicesQuery } from "../queries/interview.queries";

// Tries that have to fail before the question can be skipped, however few microphones there are.
const MIN_TRIES = 2;

type MicrophoneFallbackProps = {
  onChosen: () => void;
  failedIds: readonly string[];
  // What is left once every microphone has failed.
  children: ReactNode;
};

// Shown when the chosen microphone fails, with the others this computer has.
export function MicrophoneFallback({ onChosen, failedIds, children }: MicrophoneFallbackProps) {
  const { t } = useTranslation("questions");
  const { t: tDesktop } = useTranslation();
  const failedId = useQuery(devicesQuery()).data?.microphoneId;
  const choose = useMutation(chooseMicrophoneMutation());
  const others = useMediaDevices("audioinput", true).filter(
    ({ deviceId, label }) => deviceId !== failedId && !isVirtualAudio(label),
  );

  const allFailed =
    failedIds.length >= MIN_TRIES && others.every(({ deviceId }) => failedIds.includes(deviceId));

  return (
    <>
      {others.length > 0 && (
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
      )}
      {allFailed && children}
    </>
  );
}
