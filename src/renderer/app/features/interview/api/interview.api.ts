import { queryOptions } from "@tanstack/react-query";
import type { AnswerInput, DraftInput, VoiceDraftInput } from "@shared/interview/interview.schema";
import { invoke } from "@/lib/ipc-client";

export const interviewQuery = () =>
  queryOptions({
    queryKey: ["interview"],
    queryFn: () => invoke("interview.get"),
    // Main pushes every change; a refetch would only race it.
    staleTime: "static",
    retry: false,
  });

// The camera and microphone that passed the identity step.
export const devicesQuery = () =>
  queryOptions({
    queryKey: ["media", "devices"],
    queryFn: () => invoke("media.devices"),
    staleTime: "static",
  });

export const diskSpaceQuery = () =>
  queryOptions({
    queryKey: ["recording", "diskSpace"],
    queryFn: () => invoke("recording.diskSpace"),
  });

export const beginInterview = () => invoke("interview.begin");

export const sendAnswer = (input: AnswerInput) => invoke("interview.answer", input);

export const saveDraft = (input: DraftInput) => invoke("interview.saveDraft", input);

export const saveVoice = (input: VoiceDraftInput) => invoke("interview.saveVoice", input);

export const dismissWarning = () => invoke("interview.dismissWarning");

export const retrySubmit = () => invoke("interview.retrySubmit");

export const exitInterview = () => invoke("interview.exit");

export const exitShown = () => invoke("interview.exitShown");

export const finishInterview = () => invoke("interview.finish");
