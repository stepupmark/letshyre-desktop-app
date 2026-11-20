import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./LoginForm";
import { RemoveLocalData } from "./RemoveLocalData";

export function LoginScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // Set by the reset flow when it brings the candidate back here.
  const state: unknown = useLocation().state;
  const changed =
    typeof state === "object" &&
    state !== null &&
    "notice" in state &&
    state.notice === "passwordChanged";
  const email =
    changed && "email" in state && typeof state.email === "string" ? state.email : undefined;

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("login.title")}</CardTitle>
            <CardDescription>{t("login.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {changed && (
              <p
                role="status"
                className="rounded-md border border-band-strong/25 bg-band-strong-soft px-3 py-2 text-sm text-band-strong"
              >
                {t("login.passwordChanged")}
              </p>
            )}
            <LoginForm
              defaultEmail={email}
              onSuccess={() => void navigate("/dashboard", { replace: true })}
            />
          </CardContent>
        </Card>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck aria-hidden className="size-4 text-primary" />
          {t("login.footSecured")}
        </p>
        <RemoveLocalData />
      </div>
    </main>
  );
}
