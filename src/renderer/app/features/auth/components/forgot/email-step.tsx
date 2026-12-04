import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { ResetError } from "@shared/auth/password-reset.schema";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendResetCodeMutation } from "../../mutations/auth.mutations";
import { errorKey, textOf } from "../../lib/forgot";
import { Heading } from "./frame";

const emailSchema = z.email().max(254);

export function EmailStep({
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
  const send = useMutation(sendResetCodeMutation());
  const failure = send.data && !send.data.ok ? send.data.error : null;
  const shown = failure ?? (send.isError ? "network" : notice);

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = emailSchema.safeParse(
          textOf(new FormData(event.currentTarget).get("email")).trim(),
        );
        setInvalid(!parsed.success);
        if (!parsed.success) return;
        send.mutate(parsed.data, { onSuccess: (result) => result.ok && onSent(parsed.data) });
      }}
    >
      <Heading title={t("forgot.emailTitle")} lead={t("forgot.emailLead")} />
      {shown && (
        <Alert variant="destructive">
          <AlertDescription>{t(errorKey(shown))}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-email`}>{t("forgot.emailLabel")}</Label>
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          className="h-11 px-3"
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
      <Button
        type="submit"
        size="lg"
        className="h-11 hover:bg-primary-hover"
        disabled={send.isPending}
      >
        {send.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
        {send.isPending ? t("forgot.sending") : t("forgot.send")}
      </Button>
    </form>
  );
}
