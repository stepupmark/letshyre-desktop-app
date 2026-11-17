import { queryOptions } from "@tanstack/react-query";
import { isLive, type InterviewPhase } from "@shared/interview/interview-machine";
import type { AnswerInput, DraftInput, VoiceDraftInput } from "@shared/interview/interview.schema";
import { invoke } from "@/lib/ipc-client";

// The phase this page first saw. Live means the page was reloaded mid-interview.
let firstPhase: InterviewPhase | null = null;

export const wasRestored = (): boolean => firstPhase !== null && isLive(firstPhase);

export const interviewQuery = () =>
  queryOptions({
    queryKey: ["interview"],
    queryFn: async () => {
      const view = await invoke("interview.get");
      firstPhase ??= view.phase;
      return view;
    },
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

// Polled on the score page while the recording finishes uploading.
export const uploadProgressQuery = () =>
  queryOptions({
    queryKey: ["recording", "progress"],
    queryFn: () => invoke("recording.progress"),
    refetchInterval: (query) => (query.state.data?.pending === 0 ? false : 2000),
  });

export const visionTierQuery = () =>
  queryOptions({
    queryKey: ["vision", "config"],
    queryFn: () => invoke("vision.config"),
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
