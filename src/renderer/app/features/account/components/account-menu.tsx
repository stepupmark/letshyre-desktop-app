import { Menu } from "@base-ui/react/menu";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown, House, LoaderCircle, LogOut, NotebookText, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NavLink, useNavigate } from "react-router";
import { logoutMutation } from "@/features/auth";
import { useSessionStore } from "@/features/session";
import { CandidateAvatar } from "./candidate-avatar";

const LINKS = [
  { to: "/dashboard", key: "account.nav.home", icon: House },
  { to: "/scorecards", key: "account.nav.scorecards", icon: NotebookText },
  { to: "/profile", key: "account.nav.profile", icon: UserRound },
] as const;

// Built on Base UI's Menu directly: adding shadcn's dropdown-menu makes the registry
// resolve the other components/ui files differently and fail ui:drift.
// During setup every item leaves the flow, so `confirmLeave` asks first and then runs `go`.
export function AccountMenu({ confirmLeave }: { confirmLeave?: (go: () => void) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useSessionStore((state) => state.snapshot.user);
  const logout = useMutation(logoutMutation());
  const logOut = () => {
    if (!logout.isPending) logout.mutate();
  };

  if (!user) return null;

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={t("account.menu.open", { name: user.name })}
        className="group flex items-center gap-1.5 rounded-full p-1 pe-2 text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring data-popup-open:bg-muted data-popup-open:text-foreground"
      >
        <CandidateAvatar name={user.name} className="size-8" />
        <ChevronDown
          aria-hidden
          className="size-4 transition-transform duration-(--duration-base) ease-out group-data-popup-open:rotate-180"
        />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="isolate z-50">
          <Menu.Popup className="w-72 origin-(--transform-origin) rounded-lg bg-popover p-1.5 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
            <Menu.Group>
              <Menu.GroupLabel className="flex items-center gap-3 px-2 pt-2 pb-3">
                <CandidateAvatar name={user.name} className="size-10" />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-medium text-foreground">{user.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                </span>
              </Menu.GroupLabel>
              <Menu.Separator className="-mx-1.5 mb-1.5 h-px bg-border" />
              {LINKS.map(({ to, key, icon: Icon }) => (
                <Menu.LinkItem
                  key={to}
                  closeOnClick
                  render={<NavLink to={to} />}
                  onClick={(event) => {
                    if (!confirmLeave) return;
                    event.preventDefault();
                    confirmLeave(() => void navigate(to));
                  }}
                  className="group/item flex min-h-9 items-center gap-2.5 rounded-md px-2 outline-hidden select-none aria-[current=page]:font-medium data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <Icon
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground group-aria-[current=page]/item:text-primary group-data-highlighted/item:text-accent-foreground"
                  />
                  {t(key)}
                </Menu.LinkItem>
              ))}
            </Menu.Group>
            <Menu.Separator className="-mx-1.5 my-1.5 h-px bg-border" />
            <Menu.Item
              closeOnClick={Boolean(confirmLeave)}
              aria-busy={logout.isPending}
              onClick={() => (confirmLeave ? confirmLeave(logOut) : logOut())}
              className="group/item flex min-h-9 items-center gap-2.5 rounded-md px-2 outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
            >
              {logout.isPending ? (
                <LoaderCircle aria-hidden className="size-4 animate-spin text-muted-foreground" />
              ) : (
                <LogOut
                  aria-hidden
                  className="size-4 text-muted-foreground group-data-highlighted/item:text-accent-foreground rtl:-scale-x-100"
                />
              )}
              {logout.isPending ? t("dashboard.loggingOut") : t("dashboard.logout")}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
