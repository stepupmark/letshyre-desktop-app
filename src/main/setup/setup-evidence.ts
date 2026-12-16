import { emptyEvidence, type SetupEvidence } from "@shared/setup/door-check";
import type { ChosenDevices } from "@shared/setup/setup.schema";
import { setReferencePhoto } from "./reference-photo";

let evidence: SetupEvidence = { ...emptyEvidence };
const noDevices: ChosenDevices = { cameraId: null, microphoneId: null };
let devices = noDevices;

// What main has seen for itself during setup. Nothing here comes from the renderer's word.
export const getEvidence = (): SetupEvidence => evidence;

export const updateEvidence = (patch: Partial<SetupEvidence>): void => {
  evidence = { ...evidence, ...patch };
};

// The camera and microphone that passed the identity step. The renderer names them, but they
// only pick which device opens; nothing is allowed on their account.
export const getChosenDevices = (): ChosenDevices => devices;

export const chooseDevice = (patch: Partial<ChosenDevices>): void => {
  devices = { ...devices, ...patch };
};

// Leaving setup keeps what the profile said; logging out forgets everything.
export const resetEvidence = (keepProfile: boolean): void => {
  setReferencePhoto(null);
  devices = noDevices;
  evidence = {
    ...emptyEvidence,
    attemptsRemaining: keepProfile ? evidence.attemptsRemaining : null,
    profileComplete: keepProfile ? evidence.profileComplete : null,
  };
};
