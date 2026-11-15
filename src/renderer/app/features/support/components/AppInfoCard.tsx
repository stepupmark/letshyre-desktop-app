import { useSuspenseQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { appInfoQuery } from "../queries/support.queries";

export function AppInfoCard() {
  const { data } = useSuspenseQuery(appInfoQuery());

  const rows = [
    ["Version", data.version],
    ["Electron", data.electron],
    ["Chromium", data.chrome],
    ["Node", data.node],
    ["Platform", `${data.platform} ${data.arch}`],
    ["Build", data.isPackaged ? "packaged" : "development"],
  ] as const;

  return (
    <section className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
      <h1 className="flex items-center gap-2 text-lg font-semibold">
        <ShieldCheck aria-hidden className="size-5 text-emerald-600" />
        {data.name}
      </h1>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-neutral-500">{label}</dt>
            <dd className="font-mono">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
