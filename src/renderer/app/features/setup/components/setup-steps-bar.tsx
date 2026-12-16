import { isIndicatorStep } from "../lib/setup-steps";
import { StepIndicator } from "./step-indicator";

export function SetupStepsBar({ current }: { current: string }) {
  if (!isIndicatorStep(current)) return null;
  return (
    <div className="border-t">
      <div className="mx-auto max-w-account px-4 py-3 sm:px-8 short:py-2">
        <StepIndicator current={current} />
      </div>
    </div>
  );
}
