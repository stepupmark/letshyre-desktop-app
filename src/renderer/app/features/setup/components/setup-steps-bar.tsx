import { isIndicatorStep } from "../lib/setup-steps";
import { StepIndicator } from "./step-indicator";

export function SetupStepsBar({ current }: { current: string }) {
  if (!isIndicatorStep(current)) return null;
  return (
    <div className="border-t">
      <div className="mx-auto max-w-5xl px-4 py-3 sm:px-8">
        <StepIndicator current={current} />
      </div>
    </div>
  );
}
