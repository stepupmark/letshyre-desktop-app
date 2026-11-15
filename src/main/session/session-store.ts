import {
  initialSession,
  reduceSession,
  type SessionEvent,
  type SessionSnapshot,
} from "@shared/session/session-machine";
import { record } from "@main/journal/event-journal";
import { broadcast } from "@main/windows/window-registry";

let state: SessionSnapshot = initialSession;

export const getSession = (): SessionSnapshot => state;

// Returns false when the machine refused the event.
export const dispatchSession = (event: SessionEvent): boolean => {
  const next = reduceSession(state, event);
  if (next === state) {
    record({ type: "session.refused", event: event.type, step: state.step });
    return false;
  }
  state = next;
  record({ type: `session.${event.type}`, step: next.step });
  broadcast("session.changed", next);
  return true;
};
