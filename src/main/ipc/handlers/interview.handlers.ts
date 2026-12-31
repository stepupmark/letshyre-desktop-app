import { IpcError } from "@shared/ipc/result";
import { toIpcError } from "@main/api/api-error";
import type { AuthManager } from "@main/auth/auth-manager";
import type { InterviewFlow } from "@main/interview/interview-flow";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { record } from "@main/journal/event-journal";
import { dispatchSession } from "@main/session/session-store";
import { chooseDevice, getChosenDevices } from "@main/setup/setup-evidence";
import { broadcast } from "@main/windows/window-registry";

type InterviewChannel =
  | "interview.get"
  | "interview.begin"
  | "interview.answer"
  | "interview.signIn"
  | "interview.saveDraft"
  | "interview.saveVoice"
  | "interview.finishVoice"
  | "interview.dismissWarning"
  | "interview.closeApps"
  | "interview.retrySubmit"
  | "interview.exit"
  | "interview.exitShown"
  | "interview.finish"
  | "wifi.status"
  | "wifi.join"
  | "wifi.turnOn"
  | "media.devices"
  | "media.opened"
  | "media.chooseMicrophone"
  | "vision.frame"
  | "vision.cameraState"
  | "vision.local"
  | "vision.config"
  | "vision.degrade";

export const createInterviewHandlers = (
  flow: InterviewFlow,
  auth: AuthManager,
): Pick<IpcHandlers, InterviewChannel> => {
  const controller = () => {
    const current = flow.controller();
    if (!current) throw new IpcError("WRONG_STATE");
    return current;
  };

  const wifi = () => {
    const current = flow.wifi();
    if (!current) throw new IpcError("WRONG_STATE");
    return current;
  };

  return {
    "interview.get": async () => {
      flow.pageLoaded();
      return controller().view();
    },

    "interview.begin": () => controller().begin(),

    "interview.answer": async (input) => {
      try {
        await controller().answer(input);
      } catch (error) {
        throw toIpcError(error);
      }
    },

    "interview.signIn": async ({ password }) => {
      const current = controller();
      const result = await auth.signInAgain(password);
      if (result.ok) current.signedIn();
      return result;
    },

    "interview.saveDraft": async (input) => controller().saveDraft(input),

    "interview.saveVoice": async (input) => controller().saveVoice(input),

    "interview.finishVoice": async (input) => controller().finishVoice(input),

    "interview.dismissWarning": async () => controller().dismissWarning(),

    "interview.closeApps": () => flow.closeApps(),

    "interview.retrySubmit": async () => controller().retrySubmit(),

    "interview.exit": async () => flow.exit(),

    "interview.exitShown": async () => flow.exitShown(),

    "wifi.status": async () => wifi().status(),

    "wifi.join": async (input) => wifi().join(input),

    "wifi.turnOn": async () => wifi().turnOn(),

    "media.devices": async () => getChosenDevices(),

    "media.opened": async ({ kind, label }) => flow.mediaOpened(kind, label),

    "media.chooseMicrophone": async ({ deviceId }) => {
      chooseDevice({ microphoneId: deviceId });
      record({ type: "media.microphoneChanged" });
      broadcast("media.microphoneChanged", { microphoneId: deviceId });
    },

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
