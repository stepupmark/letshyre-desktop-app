import { DashboardScreen } from "@/features/dashboard";
import { profileQuery } from "@/features/profile";
import { queryClient } from "@/lib/query-client";
import { requireStep } from "@/features/session";
import { SETUP_STEPS } from "@shared/session/session-machine";

export async function clientLoader() {
  await requireStep(SETUP_STEPS);
  void queryClient.query(profileQuery()).catch(() => undefined);
  return null;
}

export default function DashboardRoute() {
  return <DashboardScreen />;
}
