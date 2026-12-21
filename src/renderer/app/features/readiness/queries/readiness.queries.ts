import { queryOptions } from "@tanstack/react-query";
import { readReadiness } from "../services/readiness.service";

export const readinessKeys = { all: ["readiness"] as const };

export const readinessQuery = () =>
  queryOptions({ queryKey: readinessKeys.all, queryFn: readReadiness });
