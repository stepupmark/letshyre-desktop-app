import { SecurityScreen } from "@/features/preflight";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["security"]);
  return null;
}

export default function SecurityRoute() {
  return <SecurityScreen />;
}
