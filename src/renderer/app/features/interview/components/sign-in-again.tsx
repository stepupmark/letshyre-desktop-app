import { useMutation } from "@tanstack/react-query";
import { useId, useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOGIN_ERROR_KEYS } from "@/features/auth";
import { useCountdown } from "@/lib/use-countdown";
import { signInAgainMutation } from "../mutations/interview.mutations";

type SignInAgainProps = { open: boolean; onSignedIn: () => void; onLeave: () => void };

// The server ended the sign-in partway through. The interview window is recorded, so the
// password is never shown in plain text here.
export function SignInAgain({ open, onSignedIn, onLeave }: SignInAgainProps) {
  const { t } = useTranslation();
  const id = useId();
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const secondsLeft = useCountdown(retryAt);
  // Main clears the prompt before this resolves, so the callback must outlive the dialog.
  const signIn = useMutation({
    ...signInAgainMutation(),
    onSuccess: (result) => {
      if (result.ok) onSignedIn();
      else
        setRetryAt(result.retryAfterSeconds ? Date.now() + result.retryAfterSeconds * 1000 : null);
    },
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    if (typeof password === "string" && password) signIn.mutate({ password });
  };

  const code = signIn.isError ? "network" : signIn.data?.ok === false ? signIn.data.code : null;
  const message =
    code === "invalidCredentials"
      ? t("signInAgain.wrongPassword")
      : code === "rateLimited" && secondsLeft > 0
        ? t("login.errors.rateLimitedCountdown", { seconds: secondsLeft })
        : code && t(LOGIN_ERROR_KEYS[code]);

  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="gap-0 p-8 data-[size=default]:sm:max-w-lg short:p-6">
        <AlertDialogTitle className="text-section font-semibold">
          {t("signInAgain.title")}
        </AlertDialogTitle>
        <AlertDialogDescription className="mt-2 text-base">
          {t("signInAgain.body")}
        </AlertDialogDescription>
        <form noValidate onSubmit={submit} className="mt-6 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-password`}>{t("login.passwordLabel")}</Label>
            <Input
              id={`${id}-password`}
              name="password"
              type="password"
              autoComplete="off"
              autoFocus
              className="h-11 px-3"
              aria-invalid={code === "invalidCredentials"}
              aria-describedby={message ? `${id}-error` : undefined}
            />
          </div>
          {message && (
            <Alert id={`${id}-error`} variant="destructive">
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="outline" className="h-10 px-4" onClick={onLeave}>
              {t("interviewWindow.exitButton")}
            </Button>
            <Button
              type="submit"
              className="h-10 px-4"
              disabled={signIn.isPending || secondsLeft > 0}
            >
              <Spinner show={signIn.isPending} />
              {t("signInAgain.submit")}
            </Button>
          </div>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
