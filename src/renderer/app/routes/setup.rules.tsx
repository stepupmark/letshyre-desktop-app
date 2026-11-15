import { RulesScreen } from "@/features/rules";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["rules"]);
  return null;
}

export default function RulesRoute() {
  return <RulesScreen />;
}
