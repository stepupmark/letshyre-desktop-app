import { useId, useState, type KeyboardEvent, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { wifiPasswordSchema } from "@shared/wifi/wifi.schema";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";
import type { JoinProblem } from "../hooks/use-wifi";

type PasswordFormProps = {
  name: string;
  problem: JoinProblem | null;
  joining: boolean;
  onConnect: (password: string) => void;
  onCancel: () => void;
};

export function PasswordForm({ name, problem, joining, onConnect, onCancel }: PasswordFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const [tooShort, setTooShort] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = wifiPasswordSchema.safeParse(
      new FormData(event.currentTarget).get("password"),
    );
    setTooShort(!password.success);
    if (password.success) onConnect(password.data);
  };

  const readCapsLock = (event: KeyboardEvent) => setCapsLock(event.getModifierState("CapsLock"));

  const error = joining
    ? null
    : tooShort
      ? t("reconnect.password.tooShort")
      : problem === "wrongPassword"
        ? t("reconnect.password.wrong")
        : problem === "passwordNeeded"
          ? t("reconnect.password.savedFailed")
          : null;

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-1.5 px-6 ps-15 pt-1.5 pb-5">
      <Label htmlFor={`${id}-password`}>{t("reconnect.password.label")}</Label>
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Never shown in plain text: this window is recorded. */}
        <Input
          id={`${id}-password`}
          name="password"
          type="password"
          autoComplete="off"
          autoFocus
          maxLength={64}
          readOnly={joining}
          className="h-10 min-w-48 flex-1 bg-card px-3"
          aria-label={t("reconnect.password.labelFor", { name })}
          aria-invalid={error !== null}
          aria-describedby={`${id}-note`}
          onChange={() => setTooShort(false)}
          onKeyDown={readCapsLock}
          onKeyUp={readCapsLock}
        />
        <Button
          type="button"
          variant="outline"
          className="h-10 px-4"
          disabled={joining}
          onClick={onCancel}
        >
          {t("reconnect.password.cancel")}
        </Button>
        <Button type="submit" className="h-10 px-4" disabled={joining}>
          <Spinner show={joining} />
          {t("reconnect.password.connect")}
        </Button>
      </div>
      <p
        id={`${id}-note`}
        role="status"
        className={cn("text-note", error ? "text-destructive" : "text-muted-foreground")}
      >
        {error ?? t("reconnect.password.hint")}
        {capsLock && ` ${t("reconnect.password.capsLock")}`}
      </p>
    </form>
  );
}
