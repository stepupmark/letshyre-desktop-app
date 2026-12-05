import {
  initialSession,
  reduceSession,
  type SessionEvent,
  type SessionSnapshot,
} from "@shared/session/session-machine";
import { record } from "@main/journal/event-journal";
import { broadcast } from "@main/windows/window-registry";

type Listener = (next: SessionSnapshot, prev: SessionSnapshot) => void;

let state: SessionSnapshot = initialSession;
const listeners = new Set<Listener>();

export const getSession = (): SessionSnapshot => state;

export const onSessionChange = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Returns false when the machine refused the event.
export const dispatchSession = (event: SessionEvent): boolean => {
  const prev = state;
  const next = reduceSession(prev, event);
  if (next === prev) {
    record({ type: "session.refused", event: event.type, step: prev.step });
    return false;
  }
  state = next;
  record({ type: `session.${event.type}`, step: next.step });
  for (const listener of listeners) listener(next, prev);
  broadcast("session.changed", next, next.step === "locked" ? "setup" : undefined);
  return true;
};
