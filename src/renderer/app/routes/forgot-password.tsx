import { ForgotScreen } from "@/features/auth";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["idle"]);
  return null;
}

export default function ForgotPasswordRoute() {
  return <ForgotScreen />;
}
