import { ProfileScreen } from "@/features/account";
import { profileQuery } from "@/features/profile";
import { queryClient } from "@/lib/query-client";
import { requireStep } from "@/features/session";

export async function clientLoader() {
  await requireStep(["authenticated"]);
  // Starts the fetch with the navigation, so the page often opens with its data.
  void queryClient.query(profileQuery()).catch(() => undefined);
  return null;
}

export default function ProfileRoute() {
  return <ProfileScreen />;
}
