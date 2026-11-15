import { IpcError } from "@shared/ipc/result";
import { toIpcError } from "@main/api/api-error";
import type { InterviewFlow } from "@main/interview/interview-flow";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { dispatchSession, getSession } from "@main/session/session-store";

type InterviewChannel =
  | "interview.get"
  | "interview.begin"
  | "interview.answer"
  | "interview.saveDraft"
  | "interview.dismissWarning"
  | "interview.retrySubmit"
  | "interview.exit"
  | "interview.finish"
  | "vision.frame"
  | "vision.config"
  | "vision.degrade";

export const createInterviewHandlers = (
  flow: InterviewFlow,
): Pick<IpcHandlers, InterviewChannel> => {
  const controller = () => {
    const current = flow.controller();
    if (!current) throw new IpcError("WRONG_STATE");
    return current;
  };

  return {
    "interview.get": async () => controller().view(),

    "interview.begin": () => controller().begin(),

    "interview.answer": async (input) => {
      try {
        await controller().answer(input);
      } catch (error) {
        throw toIpcError(error);
      }
    },

    "interview.saveDraft": async (text) => controller().saveDraft(text),

    "interview.dismissWarning": async () => controller().dismissWarning(),

    "interview.retrySubmit": async () => controller().retrySubmit(),

    // Before the first question nothing has been used up, so leaving just unlocks.
    "interview.exit": async () => {
      if (getSession().step === "locked" && !controller().isStarted()) {
        dispatchSession({ type: "lockReleased" });
        return;
      }
      controller().exit();
    },

    "vision.frame": async ({ jpeg }) => {
      flow.frame(jpeg);
    },

    "vision.config": async () => flow.governor.settings(),

    "vision.degrade": async ({ reason }) => flow.governor.degrade(reason),

    "interview.finish": async () => {
      dispatchSession({ type: "restarted" });
    },
  };
};
