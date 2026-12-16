import { useTranslation } from "react-i18next";
import { CHECK_IDS } from "@shared/policy/scan.schema";
import { CHECK_COPY } from "../lib/check-copy";

// The first scan names what it looks at. It reports once at the end, so every row waits together.
export function CheckingList() {
  const { t } = useTranslation();
  return (
    <section className="border-y">
      <p className="border-b py-3 text-sm text-muted-foreground">{t("preflight.firstRunHint")}</p>
      <ul>
        {CHECK_IDS.map((id) => (
          <li
            key={id}
            className="flex items-center gap-4 border-t py-3 first:border-t-0 short:py-2"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="font-medium">{t(CHECK_COPY[id].title)}</p>
              <p className="text-sm text-pretty text-muted-foreground">{t(CHECK_COPY[id].why)}</p>
            </div>
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("preflight.checking")}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
