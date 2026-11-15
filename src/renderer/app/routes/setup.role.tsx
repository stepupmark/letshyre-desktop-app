import { RoleScreen } from "@/features/role-selection";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["role"]);
  return null;
}

export default function RoleRoute() {
  return <RoleScreen />;
}
