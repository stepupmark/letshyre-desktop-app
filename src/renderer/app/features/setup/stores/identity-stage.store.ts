import { create } from "zustand";
import type { IdentityStage } from "../lib/setup-steps";

type IdentityStageStore = {
  stage: IdentityStage | null;
  setStage: (stage: IdentityStage | null) => void;
};

// The identity stage on screen, which lives in the page, for the step bar in the header.
export const useIdentityStageStore = create<IdentityStageStore>()((set) => ({
  stage: null,
  setStage: (stage) => set({ stage }),
}));
