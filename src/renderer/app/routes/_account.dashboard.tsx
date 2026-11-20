import { DashboardScreen } from "@/features/dashboard";
import { requireStep } from "@/features/session";
import { SETUP_STEPS } from "@shared/session/session-machine";

export async function clientLoader() {
  await requireStep(SETUP_STEPS);
  return null;
}

export default function DashboardRoute() {
  return <DashboardScreen />;
}
