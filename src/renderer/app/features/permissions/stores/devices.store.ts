import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type DevicesStore = {
  cameraId: string | null;
  microphoneId: string | null;
  setDevice: (kind: "camera" | "microphone", id: string) => void;
};

// The devices that passed the permissions step, reused by identity and the interview.
export const useDevicesStore = create<DevicesStore>()(
  persist(
    (set) => ({
      cameraId: null,
      microphoneId: null,
      setDevice: (kind, id) => set(kind === "camera" ? { cameraId: id } : { microphoneId: id }),
    }),
    { name: "devices", storage: createJSONStorage(() => sessionStorage) },
  ),
);
