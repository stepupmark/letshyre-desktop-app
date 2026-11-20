import { ScorecardScreen } from "@/features/account";
import { requireStep } from "@/features/session";
import type { Route } from "./+types/_account.scorecards.$scorecardId";

export async function clientLoader() {
  await requireStep(["authenticated"]);
  return null;
}

export default function ScorecardRoute({ params }: Route.ComponentProps) {
  return <ScorecardScreen key={params.scorecardId} id={params.scorecardId} />;
}
