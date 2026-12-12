import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { ACCOUNT_PAGES } from "../lib/pages";

export function AccountNav() {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("account.nav.label")} className="flex self-stretch">
      <ul className="flex">
        {ACCOUNT_PAGES.map(({ to, key }) => (
          <li key={to} className="flex">
            <NavLink
              to={to}
              className="relative flex items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand after:opacity-0 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:text-foreground aria-[current=page]:after:opacity-100"
            >
              {t(key)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
