import { LanguageScreen } from "@/features/setup";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["authenticated"]);
  return null;
}

export default function LanguageRoute() {
  return <LanguageScreen />;
}
