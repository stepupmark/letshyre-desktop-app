import { queryOptions } from "@tanstack/react-query";
import { getAppInfo } from "../api/support.api";

export const supportKeys = {
  all: ["support"] as const,
  appInfo: () => [...supportKeys.all, "app-info"] as const,
};

export const appInfoQuery = () =>
  queryOptions({
    queryKey: supportKeys.appInfo(),
    queryFn: getAppInfo,
    staleTime: "static",
  });
