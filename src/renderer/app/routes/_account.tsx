import { Outlet } from "react-router";
import { AccountShell } from "@/features/account";

export default function AccountLayout() {
  return (
    <AccountShell>
      <Outlet />
    </AccountShell>
  );
}
