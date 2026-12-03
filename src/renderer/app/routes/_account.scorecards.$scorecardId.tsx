import { scorecardQuery, ScorecardScreen } from "@/features/account";
import { queryClient } from "@/lib/query-client";
import { requireStep } from "@/features/session";
import type { Route } from "./+types/_account.scorecards.$scorecardId";

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  await requireStep(["authenticated"]);
  // Starts the fetch with the navigation, so the page often opens with its data.
  void queryClient.query(scorecardQuery(params.scorecardId)).catch(() => undefined);
  return null;
}

export default function ScorecardRoute({ params }: Route.ComponentProps) {
  return <ScorecardScreen key={params.scorecardId} id={params.scorecardId} />;
}
