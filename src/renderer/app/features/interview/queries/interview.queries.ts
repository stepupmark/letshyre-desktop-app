import { queryOptions } from "@tanstack/react-query";
import { isLive, type InterviewPhase } from "@shared/interview/interview-machine";
import { invoke } from "@/lib/ipc-client";

export const interviewKeys = {
  all: ["interview"] as const,
  view: () => [...interviewKeys.all, "view"] as const,
  devices: () => [...interviewKeys.all, "devices"] as const,
  uploadProgress: () => [...interviewKeys.all, "uploadProgress"] as const,
  visionConfig: () => [...interviewKeys.all, "visionConfig"] as const,
  diskSpace: () => [...interviewKeys.all, "diskSpace"] as const,
  begin: () => [...interviewKeys.all, "begin"] as const,
  answer: () => [...interviewKeys.all, "answer"] as const,
  dismissWarning: () => [...interviewKeys.all, "dismissWarning"] as const,
  exit: () => [...interviewKeys.all, "exit"] as const,
  finish: () => [...interviewKeys.all, "finish"] as const,
  retrySubmit: () => [...interviewKeys.all, "retrySubmit"] as const,
};

// The phase this page first saw. Live means the page was reloaded mid-interview.
let firstPhase: InterviewPhase | null = null;

export const wasRestored = (): boolean => firstPhase !== null && isLive(firstPhase);

export const interviewQuery = () =>
  queryOptions({
    queryKey: interviewKeys.view(),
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
    queryKey: interviewKeys.devices(),
    queryFn: () => invoke("media.devices"),
    staleTime: "static",
  });

// Polled on the score page while the recording finishes uploading.
export const uploadProgressQuery = () =>
  queryOptions({
    queryKey: interviewKeys.uploadProgress(),
    queryFn: () => invoke("recording.progress"),
    refetchInterval: (query) => (query.state.data?.pending === 0 ? false : 2000),
  });

export const visionTierQuery = () =>
  queryOptions({
    queryKey: interviewKeys.visionConfig(),
    queryFn: () => invoke("vision.config"),
    staleTime: "static",
  });

export const diskSpaceQuery = () =>
  queryOptions({
    queryKey: interviewKeys.diskSpace(),
    queryFn: () => invoke("recording.diskSpace"),
  });
