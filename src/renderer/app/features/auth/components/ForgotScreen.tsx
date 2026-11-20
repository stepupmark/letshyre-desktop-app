import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { z } from "zod";
import type { ResetError } from "@shared/account/account.schema";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";
import { saveNewPassword, sendResetCode, verifyResetCode } from "../api/password.api";
import { useCountdown } from "../hooks/useCountdown";
import { maskEmail, passwordStrength } from "../lib/password";

type Step = "email" | "code" | "password";

const STEPS: Step[] = ["email", "code", "password"];
const RESEND_AFTER_MS = 30_000;
const CODE_LENGTH = 6;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

const emailSchema = z.email().max(254);

const errorKey = (error: ResetError) => `forgot.errors.${error}` as const;

function Frame({ step, children }: { step: Step; children: ReactNode }) {
  const { t } = useTranslation();
  const index = STEPS.indexOf(step);
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <img src="/logo.png" alt="LetsHyre" className="h-7 self-start" />
        <section className="flex flex-col gap-6 rounded-xl border bg-card p-6">
          <div className="flex flex-col gap-2">
            <div aria-hidden className="grid grid-cols-3 gap-1.5">
              {STEPS.map((each, i) => (
                <span
                  key={each}
                  className={cn(
                    "h-1 rounded-full bg-muted transition-colors duration-300",
                    i <= index && "bg-primary",
                  )}
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {t("forgot.stepOf", { step: index + 1 })}
            </p>
          </div>
          {children}
        </section>
      </div>
    </main>
  );
}

function Heading({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {lead && <p className="text-sm text-pretty text-muted-foreground">{lead}</p>}
    </div>
  );
}

function EmailStep({
  initial,
  notice,
  onSent,
}: {
  initial: string;
  notice: ResetError | null;
  onSent: (email: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [invalid, setInvalid] = useState(false);
  const send = useMutation({ mutationKey: ["password", "sendCode"], mutationFn: sendResetCode });
  const failure = send.data && !send.data.ok ? send.data.error : null;
  const shown = failure ?? (send.isError ? "network" : notice);

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = emailSchema.safeParse(
          String(new FormData(event.currentTarget).get("email") ?? "").trim(),
        );
        setInvalid(!parsed.success);
        if (!parsed.success) return;
        send.mutate(parsed.data, { onSuccess: (result) => result.ok && onSent(parsed.data) });
      }}
    >
      <Heading title={t("forgot.emailTitle")} lead={t("forgot.emailLead")} />
      {shown && <Alert>{t(errorKey(shown))}</Alert>}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-email`}>{t("forgot.emailLabel")}</Label>
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={initial}
          autoFocus
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-email-error` : undefined}
        />
        {invalid && (
          <p id={`${id}-email-error`} className="text-sm text-destructive">
            {t("forgot.emailInvalid")}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" disabled={send.isPending}>
        {send.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
        {send.isPending ? t("forgot.sending") : t("forgot.send")}
      </Button>
      <Link
        to="/login"
        className="self-start text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        {t("forgot.backToSignIn")}
      </Link>
    </form>
  );
}

function CodeStep({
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
  const verify = useMutation({ mutationKey: ["password", "verify"], mutationFn: verifyResetCode });
  const resend = useMutation({ mutationKey: ["password", "resend"], mutationFn: sendResetCode });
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
        if (result.error === "incorrect") setCode("");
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
      {error && <Alert>{t(errorKey(error))}</Alert>}
      {resent && !error && (
        <p role="status" className="text-sm text-primary">
          {t("forgot.resent")}
        </p>
      )}
      <div className="flex flex-col gap-2">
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
          className="h-14 text-center text-2xl font-semibold tracking-[0.6em] tabular-nums"
          onChange={(event) => {
            const next = event.target.value.replaceAll(/\D/g, "").slice(0, CODE_LENGTH);
            setCode(next);
            if (next.length === CODE_LENGTH) submit(next);
          }}
        />
        <p className="text-xs text-muted-foreground">{t("forgot.spamHint")}</p>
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

const STRENGTH = ["", "weak", "fair", "good", "strong"] as const;

function StrengthMeter({ password }: { password: string }) {
  const { t } = useTranslation();
  const strength = passwordStrength(password);
  if (strength === 0) return null;
  const label = STRENGTH[strength] || "weak";
  const tip =
    strength === 1
      ? t("forgot.strength.tipWeak")
      : strength === 2
        ? t("forgot.strength.tipFair")
        : null;
  return (
    <div className="flex flex-col gap-1.5" aria-live="polite">
      <div aria-hidden className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className={cn(
              "h-1 rounded-full bg-muted",
              level <= strength && strength === 1 && "bg-band-low",
              level <= strength && strength === 2 && "bg-band-partial",
              level <= strength && strength >= 3 && "bg-band-strong",
            )}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {t("forgot.strength.label")}:{" "}
        <span className="font-medium text-foreground">{t(`forgot.strength.${label}`)}</span>
        {tip && <> {tip}</>}
      </p>
    </div>
  );
}

function PasswordStep({
  onSaved,
  onLost,
}: {
  onSaved: () => void;
  onLost: (error: ResetError) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [problem, setProblem] = useState<"passwordMin" | "passwordMax" | "passwordsDiffer" | null>(
    null,
  );
  const save = useMutation({ mutationKey: ["password", "save"], mutationFn: saveNewPassword });
  const failure = save.data && !save.data.ok ? save.data.error : save.isError ? "network" : null;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const confirm = String(new FormData(event.currentTarget).get("confirm") ?? "");
        const next =
          password.length < PASSWORD_MIN
            ? "passwordMin"
            : password.length > PASSWORD_MAX
              ? "passwordMax"
              : password !== confirm
                ? "passwordsDiffer"
                : null;
        setProblem(next);
        if (next) return;
        save.mutate(password, {
          onSuccess: (result) => {
            if (result.ok) onSaved();
            else if (result.error === "sessionLost") onLost(result.error);
          },
        });
      }}
    >
      <Heading title={t("forgot.passwordTitle")} lead={t("forgot.passwordLead")} />
      {failure && failure !== "sessionLost" && <Alert>{t(errorKey(failure))}</Alert>}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-password`}>{t("forgot.newPassword")}</Label>
        <div className="relative">
          <Input
            id={`${id}-password`}
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            autoFocus
            value={password}
            className="pe-11"
            aria-invalid={problem === "passwordMin" || problem === "passwordMax"}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute inset-y-0 end-0 h-full"
            aria-label={t("login.showPassword")}
            aria-pressed={visible}
            onClick={() => setVisible((shown) => !shown)}
          >
            {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </Button>
        </div>
        <StrengthMeter password={password} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-confirm`}>{t("forgot.confirmPassword")}</Label>
        <Input
          id={`${id}-confirm`}
          name="confirm"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          aria-invalid={problem === "passwordsDiffer"}
        />
      </div>
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {t(`forgot.${problem}`)}
        </p>
      )}
      <Button type="submit" size="lg" disabled={save.isPending}>
        {save.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
        {save.isPending ? t("forgot.saving") : t("forgot.save")}
      </Button>
    </form>
  );
}

// Email, code, new password. The code's session lives in main; losing it starts over.
export function ForgotScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<ResetError | null>(null);

  const restart = (reason: ResetError) => {
    setNotice(reason);
    setStep("email");
  };

  return (
    <Frame step={step}>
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
    </Frame>
  );
}
