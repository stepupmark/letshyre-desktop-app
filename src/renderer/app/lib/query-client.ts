import { QueryClient } from "@tanstack/react-query";
import { AppError } from "./ipc-client";

// Auth and input errors will not fix themselves on a retry.
const isRetryable = (error: unknown): boolean =>
  !(error instanceof AppError) || ["NETWORK", "TIMEOUT", "SERVER"].includes(error.code);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => failureCount < 2 && isRetryable(error),
    },
  },
});
