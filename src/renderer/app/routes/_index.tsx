import { AppInfoCard, appInfoQuery } from "@/features/support";
import { queryClient } from "@/lib/query-client";

export async function clientLoader() {
  await queryClient.query(appInfoQuery());
  return null;
}

export default function IndexRoute() {
  return (
    <main className="grid min-h-screen place-items-center p-8">
      <AppInfoCard />
    </main>
  );
}
