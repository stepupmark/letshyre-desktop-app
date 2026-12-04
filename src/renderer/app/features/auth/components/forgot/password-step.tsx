import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ResetError } from "@shared/auth/password-reset.schema";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveNewPasswordMutation } from "../../mutations/auth.mutations";
import { errorKey, textOf } from "../../lib/forgot";
import { Heading } from "./frame";
import { StrengthMeter } from "./strength-meter";

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

export function PasswordStep({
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
  const save = useMutation(saveNewPasswordMutation());
  const failure = save.data && !save.data.ok ? save.data.error : save.isError ? "network" : null;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const confirm = textOf(new FormData(event.currentTarget).get("confirm"));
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
      {failure && failure !== "sessionLost" && (
        <Alert variant="destructive">
          <AlertDescription>{t(errorKey(failure))}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-password`}>{t("forgot.newPassword")}</Label>
        <div className="relative">
          <Input
            id={`${id}-password`}
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            autoFocus
            value={password}
            className="h-11 px-3 pe-11"
            aria-invalid={problem === "passwordMin" || problem === "passwordMax"}
            aria-describedby={
              problem === "passwordMin" || problem === "passwordMax" ? `${id}-problem` : undefined
            }
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute end-1 top-1/2 size-8 -translate-y-1/2 text-muted-foreground"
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
          className="h-11 px-3"
          aria-invalid={problem === "passwordsDiffer"}
          aria-describedby={problem === "passwordsDiffer" ? `${id}-problem` : undefined}
        />
      </div>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-sm text-destructive">
          {t(`forgot.${problem}`)}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        className="h-11 hover:bg-primary-hover"
        disabled={save.isPending}
      >
        {save.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
        {save.isPending ? t("forgot.saving") : t("forgot.save")}
      </Button>
    </form>
  );
}
