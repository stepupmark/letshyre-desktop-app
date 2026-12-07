import { create } from "zustand";

export type CapturedPhoto = { blob: Blob; url: string };

type CheckedPhotoStore = {
  photo: CapturedPhoto | null;
  keep: (photo: CapturedPhoto | null) => void;
};

// The last photo sent for matching, so the result still shows it after the candidate steps back
// to permissions and returns. Main keeps only whether it matched.
export const useCheckedPhotoStore = create<CheckedPhotoStore>()((set, get) => ({
  photo: null,
  keep: (photo) => {
    const previous = get().photo;
    if (previous && previous.url !== photo?.url) URL.revokeObjectURL(previous.url);
    set({ photo });
  },
}));
