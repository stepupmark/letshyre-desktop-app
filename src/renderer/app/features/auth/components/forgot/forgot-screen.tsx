import { useState } from "react";
import { useNavigate } from "react-router";
import type { ResetError } from "@shared/auth/password-reset.schema";
import { Swap } from "@/components/ui/motion";
import { FORGOT_STEPS, type ForgotStep } from "../../lib/forgot";
import { CodeStep } from "./code-step";
import { EmailStep } from "./email-step";
import { Frame } from "./frame";
import { PasswordStep } from "./password-step";

// Email, code, new password. The code's session lives in main; losing it starts over.
export function ForgotScreen() {
  const navigate = useNavigate();
  const [step, setStepState] = useState<ForgotStep>("email");
  const [direction, setDirection] = useState<1 | -1>(1);
  const setStep = (next: ForgotStep) => {
    setDirection(FORGOT_STEPS.indexOf(next) >= FORGOT_STEPS.indexOf(step) ? 1 : -1);
    setStepState(next);
  };
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<ResetError | null>(null);

  const restart = (reason: ResetError) => {
    setNotice(reason);
    setStep("email");
  };

  return (
    <Frame step={step}>
      <Swap id={step} direction={direction} className="flex flex-col gap-6">
        {step === "email" && (
          <EmailStep
            initial={email}
            notice={notice}
            onSent={(sent) => {
              setEmail(sent);
              setNotice(null);
              setStep("code");
            }}
          />
        )}
        {step === "code" && (
          <CodeStep
            email={email}
            onVerified={() => setStep("password")}
            onLost={restart}
            onChangeEmail={() => setStep("email")}
          />
        )}
        {step === "password" && (
          <PasswordStep
            onLost={restart}
            onSaved={() =>
              void navigate("/login", {
                replace: true,
                state: { notice: "passwordChanged", email },
              })
            }
          />
        )}
      </Swap>
    </Frame>
  );
}
