import type { AnswerInput, DraftInput, VoiceDraftInput } from "@shared/interview/interview.schema";
import type { IpcInput } from "@shared/ipc/contract";
import { invoke } from "@/lib/ipc-client";

export const beginInterview = () => invoke("interview.begin");

export const sendAnswer = (input: AnswerInput) => invoke("interview.answer", input);

export const signInAgain = (input: IpcInput<"interview.signIn">) =>
  invoke("interview.signIn", input);

export const chooseMicrophone = (deviceId: string) =>
  invoke("media.chooseMicrophone", { deviceId });

export const saveDraft = (input: DraftInput) => invoke("interview.saveDraft", input);

export const saveVoice = (input: VoiceDraftInput) => invoke("interview.saveVoice", input);

export const finishVoice = (input: VoiceDraftInput) => invoke("interview.finishVoice", input);

export const dismissWarning = () => invoke("interview.dismissWarning");

export const closeApps = () => invoke("interview.closeApps");

export const retrySubmit = () => invoke("interview.retrySubmit");

export const exitInterview = () => invoke("interview.exit");

export const exitShown = () => invoke("interview.exitShown");

export const finishInterview = () => invoke("interview.finish");
