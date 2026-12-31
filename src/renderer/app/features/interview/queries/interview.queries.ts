import { queryOptions } from "@tanstack/react-query";
import { isLive, type InterviewPhase } from "@shared/interview/interview-machine";
import { invoke } from "@/lib/ipc-client";

export const interviewKeys = {
  all: ["interview"] as const,
  view: () => [...interviewKeys.all, "view"] as const,
  devices: () => [...interviewKeys.all, "devices"] as const,
  uploadProgress: () => [...interviewKeys.all, "uploadProgress"] as const,
  begin: () => [...interviewKeys.all, "begin"] as const,
  signInAgain: () => [...interviewKeys.all, "signInAgain"] as const,
  chooseMicrophone: () => [...interviewKeys.all, "chooseMicrophone"] as const,
  answer: () => [...interviewKeys.all, "answer"] as const,
  dismissWarning: () => [...interviewKeys.all, "dismissWarning"] as const,
  closeApps: () => [...interviewKeys.all, "closeApps"] as const,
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

// The camera and microphone that passed the identity step, or the one chosen since.
export const devicesQuery = () =>
  queryOptions({
    queryKey: interviewKeys.devices(),
    queryFn: () => invoke("media.devices"),
    staleTime: "static",
  });

export const uploadProgressQuery = () =>
  queryOptions({
    queryKey: interviewKeys.uploadProgress(),
    queryFn: () => invoke("recording.progress"),
    // Nothing pending can still fail while the server joins the recording.
    refetchInterval: (query) => (query.state.data?.settled ? false : 2000),
  });
