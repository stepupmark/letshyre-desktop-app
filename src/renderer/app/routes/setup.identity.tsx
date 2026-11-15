import { IdentityScreen } from "@/features/identity";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["identity"]);
  return null;
}

export default function IdentityRoute() {
  return <IdentityScreen />;
}
