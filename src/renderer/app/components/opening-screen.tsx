import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/page-title";

type OpeningScreenProps = { title: string; note: string; children?: ReactNode };

// Shown by both windows while the interview opens, so one hands over to the other unseen.
export function OpeningScreen({ title, note, children }: OpeningScreenProps) {
  return (
    <div className="grid min-h-dvh place-items-center content-center gap-8 bg-background px-6 py-8">
      <div className="flex max-w-md flex-col items-center gap-2 text-center" role="status">
        <LoaderCircle aria-hidden className="mb-4 size-7 animate-spin text-primary" />
        <PageTitle size="notice">{title}</PageTitle>
        <p className="text-muted-foreground">{note}</p>
      </div>
      {children}
    </div>
  );
}
