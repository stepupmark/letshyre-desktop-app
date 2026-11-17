import { InterviewError, InterviewScreen } from "@/features/interview";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["locked", "interviewing", "submitting", "done"]);
  return null;
}

export default function InterviewRoute() {
  return <InterviewScreen />;
}

export function ErrorBoundary() {
  return <InterviewError />;
}
