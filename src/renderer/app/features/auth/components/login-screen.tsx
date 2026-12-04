import { CircleCheck, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { PageTitle } from "@/components/page-title";
import { AuthLayout } from "./auth-layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Notice } from "@/components/notice";
import { LoginForm } from "./login-form";
import { RemoveLocalData } from "./remove-local-data";

export function LoginScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const state: unknown = useLocation().state;
  const changed =
    typeof state === "object" &&
    state !== null &&
    "notice" in state &&
    state.notice === "passwordChanged";
  const email =
    changed && "email" in state && typeof state.email === "string" ? state.email : undefined;

  return (
    <AuthLayout>
      <Card className="gap-5 py-6">
        <CardHeader className="px-6">
          <CardTitle>
            <PageTitle>{t("login.title")}</PageTitle>
          </CardTitle>
          <CardDescription>{t("login.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 px-6">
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
      <div className="flex flex-col gap-3">
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck aria-hidden className="size-4 text-primary" />
          {t("login.footSecured")}
        </p>
        <RemoveLocalData />
      </div>
    </AuthLayout>
  );
}
