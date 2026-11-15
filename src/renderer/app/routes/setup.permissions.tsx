import { PermissionsScreen } from "@/features/permissions";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["permissions"]);
  return null;
}

export default function PermissionsRoute() {
  return <PermissionsScreen />;
}
