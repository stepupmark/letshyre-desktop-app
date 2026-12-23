import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { OffPathArt } from "@/components/status-art";
import { StatusFigureScreen } from "@/components/status-figure-screen";
import { StatusText } from "@/components/status-screen";

// i18n may be what failed, so every string has its English fallback.
export function NotFoundScreen() {
  const { t } = useTranslation();

  return (
    <StatusFigureScreen figure={<OffPathArt />}>
      <StatusText
        title={
          <PageTitle size="notice">
            {t("common.notFoundTitle", "We couldn’t open that screen")}
          </PageTitle>
        }
      >
        {t(
          "common.notFoundBody",
          "It isn’t part of this app. Go back and you’ll carry on from your current step.",
        )}
      </StatusText>
      <Button size="lg" onClick={() => window.location.assign("/")}>
        <ArrowLeft aria-hidden className="rtl:-scale-x-100" />
        {t("common.notFoundAction", "Take me back")}
      </Button>
    </StatusFigureScreen>
  );
}
