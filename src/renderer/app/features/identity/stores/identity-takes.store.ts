import { create } from "zustand";
import type { HeadTurn } from "@shared/setup/setup.schema";
import { isSetupStep } from "@shared/session/session-machine";
import { useSessionStore } from "@/features/session";

export type Recording = { blob: Blob; url: string; durationMs: number };
export type CapturedPhoto = { blob: Blob; url: string; headTurn: HeadTurn };

type IdentityTakesStore = {
  voice: Recording | null;
  photo: CapturedPhoto | null;
  // Asked once per setup, not again for each retake.
  headTurnDeclined: boolean;
  keepVoice: (voice: Recording | null) => void;
  keepPhoto: (photo: CapturedPhoto | null) => void;
};

const release = (previous: { url: string } | null, next: { url: string } | null) => {
  if (previous && previous.url !== next?.url) URL.revokeObjectURL(previous.url);
};

// The last voice and photo main accepted, so stepping back shows them instead of starting over.
// Main keeps only whether each was accepted.
export const useIdentityTakesStore = create<IdentityTakesStore>()((set, get) => ({
  voice: null,
  photo: null,
  headTurnDeclined: false,
  keepVoice: (voice) => {
    release(get().voice, voice);
    set({ voice });
  },
  keepPhoto: (photo) => {
    release(get().photo, photo);
    set({ photo });
  },
}));

// Takes belong to one setup: drop them when it ends.
useSessionStore.subscribe(({ snapshot }, previous) => {
  const ended = snapshot.step === "idle" || snapshot.step === "authenticated";
  if (!ended || !isSetupStep(previous.snapshot.step)) return;
  const { keepVoice, keepPhoto } = useIdentityTakesStore.getState();
  keepVoice(null);
  keepPhoto(null);
  useIdentityTakesStore.setState({ headTurnDeclined: false });
});
