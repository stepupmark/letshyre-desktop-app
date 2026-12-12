import { House, NotebookText, UserRound } from "lucide-react";

export const ACCOUNT_PAGES = [
  { to: "/dashboard", key: "account.nav.home", icon: House },
  { to: "/scorecards", key: "account.nav.scorecards", icon: NotebookText },
  { to: "/profile", key: "account.nav.profile", icon: UserRound },
] as const;
