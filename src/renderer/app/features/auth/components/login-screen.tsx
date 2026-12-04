import { CircleCheck, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { Reveal, RevealItem } from "@/components/motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Notice } from "@/components/notice";
import { LoginForm } from "./login-form";
import { RemoveLocalData } from "./remove-local-data";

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
      <Reveal id="login" className="flex w-full max-w-sm flex-col gap-6">
        <RevealItem>
          <Card>
            <CardHeader>
              <CardTitle>
                <h1 className="text-xl font-semibold tracking-tight">{t("login.title")}</h1>
              </CardTitle>
              <CardDescription>{t("login.subtitle")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {changed && (
                <Notice role="status" tone="success" icon={CircleCheck}>
                  {t("login.passwordChanged")}
                </Notice>
              )}
              <LoginForm
                defaultEmail={email}
                onSuccess={() => void navigate("/dashboard", { replace: true })}
              />
            </CardContent>
          </Card>
        </RevealItem>
        <RevealItem className="flex flex-col gap-6">
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck aria-hidden className="size-4 text-primary" />
            {t("login.footSecured")}
          </p>
          <RemoveLocalData />
        </RevealItem>
      </Reveal>
    </main>
  );
}
