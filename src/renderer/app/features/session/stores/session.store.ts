import { create } from "zustand";
import { initialSession, type SessionSnapshot } from "@shared/session/session-machine";

type SessionState = {
  snapshot: SessionSnapshot;
  setSnapshot: (snapshot: SessionSnapshot) => void;
};

// A mirror of main's session. Main decides; this only renders it.
export const useSessionStore = create<SessionState>()((set) => ({
  snapshot: initialSession,
  setSnapshot: (snapshot) => set({ snapshot }),
}));
