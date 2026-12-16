import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useSessionStore } from "@/features/session";

type DevicesStore = {
  cameraId: string | null;
  microphoneId: string | null;
  setDevice: (kind: "camera" | "microphone", id: string) => void;
  forget: () => void;
};

// The devices that passed the permissions step, reused by identity and the interview.
export const useDevicesStore = create<DevicesStore>()(
  persist(
    (set) => ({
      cameraId: null,
      microphoneId: null,
      setDevice: (kind, id) => set(kind === "camera" ? { cameraId: id } : { microphoneId: id }),
      forget: () => set({ cameraId: null, microphoneId: null }),
    }),
    { name: "devices", storage: createJSONStorage(() => sessionStorage) },
  ),
);

// The next person to sign in picks their own.
useSessionStore.subscribe(({ snapshot }, previous) => {
  if (snapshot.step === "idle" && previous.snapshot.step !== "idle") {
    useDevicesStore.getState().forget();
  }
});
