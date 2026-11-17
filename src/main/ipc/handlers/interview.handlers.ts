import { IpcError } from "@shared/ipc/result";
import { toIpcError } from "@main/api/api-error";
import type { InterviewFlow } from "@main/interview/interview-flow";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { dispatchSession } from "@main/session/session-store";
import { getChosenDevices } from "@main/setup/setup-evidence";

type InterviewChannel =
  | "interview.get"
  | "interview.begin"
  | "interview.answer"
  | "interview.saveDraft"
  | "interview.saveVoice"
  | "interview.dismissWarning"
  | "interview.retrySubmit"
  | "interview.exit"
  | "interview.exitShown"
  | "interview.finish"
  | "media.devices"
  | "media.opened"
  | "vision.frame"
  | "vision.cameraState"
  | "vision.local"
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

    "interview.saveDraft": async (input) => controller().saveDraft(input),

    "interview.saveVoice": async (input) => controller().saveVoice(input),

    "interview.dismissWarning": async () => controller().dismissWarning(),

    "interview.retrySubmit": async () => controller().retrySubmit(),

    "interview.exit": async () => flow.exit(),

    "interview.exitShown": async () => flow.exitShown(),

    "media.devices": async () => getChosenDevices(),

    "media.opened": async ({ kind, label }) => flow.mediaOpened(kind, label),

    "vision.frame": async ({ jpeg }) => {
      flow.frame(jpeg);
    },

    "vision.cameraState": async (state) => flow.cameraState(state),

    "vision.local": async ({ faces, phone }) => flow.local(faces, phone),

    "vision.config": async () => flow.governor.settings(),

    "vision.degrade": async ({ reason }) => flow.governor.degrade(reason),

    "interview.finish": async () => {
      dispatchSession({ type: "restarted" });
    },
  };
};
