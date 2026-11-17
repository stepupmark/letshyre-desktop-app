import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./LoginForm";
import { RemoveLocalData } from "./RemoveLocalData";

export function LoginScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("login.title")}</CardTitle>
            <CardDescription>{t("login.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm onSuccess={() => void navigate("/dashboard", { replace: true })} />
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
