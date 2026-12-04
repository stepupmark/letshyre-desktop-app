import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCountdown } from "../hooks/use-countdown";
import { useLoginForm } from "../hooks/use-login-form";
import { FIELD_ERROR_KEYS, LOGIN_ERROR_KEYS } from "../lib/login-messages";

type LoginFormProps = { onSuccess: () => void; defaultEmail?: string | undefined };

export function LoginForm({ onSuccess, defaultEmail }: LoginFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const { handleSubmit, fieldErrors, failure, retryAt, isPending } = useLoginForm(onSuccess);
  const secondsLeft = useCountdown(retryAt);

  const failureMessage = (() => {
    if (!failure) return null;
    if (failure.code === "rateLimited" && secondsLeft > 0) {
      return t("login.errors.rateLimitedCountdown", { seconds: secondsLeft });
    }
    return t(LOGIN_ERROR_KEYS[failure.code]);
  })();

  const emailError = fieldErrors.email && t(FIELD_ERROR_KEYS[fieldErrors.email]);
  const passwordError = fieldErrors.password && t(FIELD_ERROR_KEYS[fieldErrors.password]);

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      {failureMessage && (
        <Alert variant="destructive">
          <AlertDescription>{failureMessage}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-email`}>{t("login.emailLabel")}</Label>
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="username"
          className="h-11 px-3"
          defaultValue={defaultEmail}
          autoFocus={!defaultEmail}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? `${id}-email-error` : undefined}
        />
        {emailError && (
          <p id={`${id}-email-error`} className="text-sm text-destructive">
            {emailError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor={`${id}-password`}>{t("login.passwordLabel")}</Label>
          <Link
            to="/forgot-password"
            className="rounded-sm text-sm font-medium text-brand-text underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
          >
            {t("login.forgot")}
          </Link>
        </div>
        <div className="relative">
          <Input
            id={`${id}-password`}
            name="password"
            type={isPasswordVisible ? "text" : "password"}
            autoComplete="current-password"
            className="h-11 px-3 pe-11"
            autoFocus={Boolean(defaultEmail)}
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? `${id}-password-error` : undefined}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute end-1 top-1/2 size-8 -translate-y-1/2 text-muted-foreground"
            aria-label={t("login.showPassword")}
            aria-pressed={isPasswordVisible}
            onClick={() => setIsPasswordVisible((visible) => !visible)}
          >
            {isPasswordVisible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </Button>
        </div>
        {passwordError && (
          <p id={`${id}-password-error`} className="text-sm text-destructive">
            {passwordError}
          </p>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        className="mt-1 h-11 text-base hover:bg-primary-hover"
        disabled={isPending || secondsLeft > 0}
      >
        {isPending && <LoaderCircle aria-hidden className="animate-spin" />}
        {isPending ? t("login.loading") : t("login.submit")}
      </Button>
    </form>
  );
}
