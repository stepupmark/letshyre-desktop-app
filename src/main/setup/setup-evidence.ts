import { emptyEvidence, type SetupEvidence } from "@shared/setup/door-check";
import { setReferencePhoto } from "./reference-photo";

let evidence: SetupEvidence = { ...emptyEvidence };

// What main has seen for itself during setup. Nothing here comes from the renderer's word.
export const getEvidence = (): SetupEvidence => evidence;

export const updateEvidence = (patch: Partial<SetupEvidence>): void => {
  evidence = { ...evidence, ...patch };
};

// Leaving setup keeps the attempt count from the profile; logging out forgets everything.
export const resetEvidence = (keepAttempts: boolean): void => {
  setReferencePhoto(null);
  evidence = {
    ...emptyEvidence,
    attemptsRemaining: keepAttempts ? evidence.attemptsRemaining : null,
  };
};
