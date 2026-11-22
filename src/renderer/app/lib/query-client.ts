import { MutationCache, QueryCache, QueryClient, type QueryKey } from "@tanstack/react-query";
import { AppError, invokeQuietly } from "./ipc-client";

// Auth and input errors will not fix themselves on a retry.
const isRetryable = (error: unknown): boolean =>
  !(error instanceof AppError) || ["NETWORK", "TIMEOUT", "SERVER"].includes(error.code);

// Main already logs its own failures. What only the page sees, like a reply that fails its
// schema or a bug in a query function, goes to main's journal so support can find it.
const report = (source: "query" | "mutation", key: QueryKey | undefined, error: unknown) => {
  if (error instanceof AppError && error.code !== "BAD_INPUT") return;
  const kind = error instanceof Error ? error.name : typeof error;
  invokeQuietly("app.reportError", {
    source,
    key: JSON.stringify(key ?? []).slice(0, 200),
    kind: kind.slice(0, 60),
  });
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (error, query) => report("query", query.queryKey, error) }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) =>
      report("mutation", mutation.options.mutationKey, error),
  }),
  // Every query and mutation goes to main over IPC, which answers with or without a network,
  // so they must not pause while the computer is offline.
  defaultOptions: {
    queries: {
      networkMode: "always",
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => failureCount < 2 && isRetryable(error),
    },
    mutations: { networkMode: "always" },
  },
});
