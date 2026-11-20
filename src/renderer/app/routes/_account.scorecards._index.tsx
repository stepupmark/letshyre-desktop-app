import { ScorecardsScreen } from "@/features/account";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["authenticated"]);
  return null;
}

export default function ScorecardsRoute() {
  return <ScorecardsScreen />;
}
