import { CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { PageTitle } from "@/components/page-title";
import { AuthLayout } from "./auth-layout";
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
      <header className="flex flex-col gap-2">
        <PageTitle size="page">{t("login.title")}</PageTitle>
        <p className="text-sm text-pretty text-muted-foreground">{t("login.subtitle")}</p>
      </header>

      {changed && (
        <Notice role="status" tone="success" icon={CircleCheck}>
          {t("login.passwordChanged")}
        </Notice>
      )}
      <LoginForm
        defaultEmail={email}
        onSuccess={() => void navigate("/dashboard", { replace: true })}
      />

      <div className="flex flex-col items-start border-t pt-3">
        <RemoveLocalData />
      </div>
    </AuthLayout>
  );
}
