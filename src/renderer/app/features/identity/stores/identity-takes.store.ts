import { create } from "zustand";

// The waveform is the speech level sampled every tick, 0 to 1.
export type Recording = { blob: Blob; url: string; waveform: number[]; durationMs: number };
export type CapturedPhoto = { blob: Blob; url: string };

type IdentityTakesStore = {
  voice: Recording | null;
  photo: CapturedPhoto | null;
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
  keepVoice: (voice) => {
    release(get().voice, voice);
    set({ voice });
  },
  keepPhoto: (photo) => {
    release(get().photo, photo);
    set({ photo });
  },
}));
