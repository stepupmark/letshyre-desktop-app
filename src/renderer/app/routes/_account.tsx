import { Outlet } from "react-router";
import { SETUP_STEPS } from "@shared/session/session-machine";
import { AccountShell } from "@/features/account";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(SETUP_STEPS);
  return null;
}

export default function AccountLayout() {
  return (
    <AccountShell>
      <Outlet />
    </AccountShell>
  );
}
