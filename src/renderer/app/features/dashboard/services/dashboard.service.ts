import { mediaErrorKey, type MediaErrorKey } from "@/features/permissions";
import { readReadiness } from "@/features/readiness";
import type { CheckupResult } from "../lib/check";
import { invoke } from "@/lib/ipc-client";

const testDevice = async (constraints: MediaStreamConstraints): Promise<MediaErrorKey | null> => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    for (const track of stream.getTracks()) track.stop();
    return null;
  } catch (error) {
    return mediaErrorKey(error);
  }
};

export const runCheckup = async (): Promise<CheckupResult> => {
  const [machine, camera, microphone, readiness] = await Promise.all([
    invoke("checkup.run"),
    testDevice({ video: true }),
    testDevice({ audio: true }),
    readReadiness(),
  ]);
  return { machine, camera, microphone, readiness };
};

export const setPracticeMode = (practice: boolean) => invoke("session.practice", { on: practice });
