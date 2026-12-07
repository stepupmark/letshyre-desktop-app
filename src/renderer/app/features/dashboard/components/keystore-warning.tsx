import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { keystoreQuery } from "../queries/dashboard.queries";

export function KeystoreWarning() {
  const { t } = useTranslation();
  const keystore = useQuery(keystoreQuery());
  if (keystore.data !== false) return null;
  return (
    <Alert variant="destructive">
      <AlertDescription>{t("dashboard.keystoreUnavailable")}</AlertDescription>
    </Alert>
  );
}
