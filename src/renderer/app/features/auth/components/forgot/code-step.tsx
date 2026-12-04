import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useAnimate } from "motion/react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ResetError } from "@shared/auth/password-reset.schema";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendResetCodeMutation, verifyResetCodeMutation } from "../../mutations/auth.mutations";
import { useCountdown } from "../../hooks/use-countdown";
import { errorKey } from "../../lib/forgot";
import { maskEmail } from "../../lib/password";
import { Heading } from "./frame";

const RESEND_AFTER_MS = 30_000;
const CODE_LENGTH = 6;

export function CodeStep({
  email,
  onVerified,
  onLost,
  onChangeEmail,
}: {
  email: string;
  onVerified: () => void;
  onLost: (error: ResetError) => void;
  onChangeEmail: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState<ResetError | null>(null);
  const [resendAt, setResendAt] = useState(() => Date.now() + RESEND_AFTER_MS);
  const [resent, setResent] = useState(false);
  const wait = useCountdown(resendAt);
  const verify = useMutation(verifyResetCodeMutation());
  const [field, shake] = useAnimate<HTMLDivElement>();
  const resend = useMutation(sendResetCodeMutation());
  const locked = error === "tooManyCodes";

  const submit = (value: string) => {
    if (value.length !== CODE_LENGTH || verify.isPending || locked) return;
    setError(null);
    setResent(false);
    verify.mutate(value, {
      onSuccess: (result) => {
        if (result.ok) return onVerified();
        if (result.error === "sessionLost") return onLost(result.error);
        setError(result.error);
        if (result.error === "incorrect") {
          setCode("");
          void shake(field.current, { x: [0, -6, 6, -4, 4, 0] }, { duration: 0.3 });
        }
      },
      onError: () => setError("network"),
    });
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit(code);
      }}
    >
      <Heading
        title={t("forgot.codeTitle")}
        lead={t("forgot.codeLead", { destination: maskEmail(email) })}
      />
      {error && (
        <Alert variant="destructive" id={`${id}-error`}>
          <AlertDescription>{t(errorKey(error))}</AlertDescription>
        </Alert>
      )}
      {resent && !error && (
        <p role="status" className="text-sm text-primary">
          {t("forgot.resent")}
        </p>
      )}
      <div ref={field} className="flex flex-col gap-2">
        <Label htmlFor={`${id}-code`}>{t("forgot.codeLabel")}</Label>
        <Input
          id={`${id}-code`}
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={CODE_LENGTH}
          autoFocus
          disabled={locked}
          aria-invalid={error === "incorrect"}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
          className="h-14 text-center text-2xl font-semibold tracking-[0.6em] tabular-nums"
          onChange={(event) => {
            const next = event.target.value.replaceAll(/\D/g, "").slice(0, CODE_LENGTH);
            setCode(next);
            if (next.length === CODE_LENGTH) submit(next);
          }}
        />
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {t("forgot.spamHint")}
        </p>
      </div>
      <Button type="submit" size="lg" disabled={verify.isPending || locked}>
        {verify.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
        {verify.isPending ? t("forgot.verifying") : t("forgot.verify")}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        {wait > 0 ? (
          <span className="text-muted-foreground tabular-nums">
            {t("forgot.resendIn", { seconds: wait })}
          </span>
        ) : (
          <button
            type="button"
            className="font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50"
            disabled={resend.isPending}
            onClick={() =>
              resend.mutate(email, {
                onSuccess: (result) => {
                  if (!result.ok) return setError(result.error);
                  setError(null);
                  setCode("");
                  setResent(true);
                  setResendAt(Date.now() + RESEND_AFTER_MS);
                },
                onError: () => setError("network"),
              })
            }
          >
            {t("forgot.resend")}
          </button>
        )}
        <button
          type="button"
          className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          onClick={onChangeEmail}
        >
          {t("forgot.change")}
        </button>
      </div>
    </form>
  );
}
