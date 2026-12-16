import { MatchMark } from "./match-mark";

// The outcome in words. The mark sits here only when there is no comparison to carry it.
export function VerdictHeader({
  match,
  title,
  message,
  withMark,
}: {
  match: boolean;
  title: string;
  message: string | null;
  withMark: boolean;
}) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 text-center">
      {withMark && <MatchMark match={match} className="size-10" />}
      <p className="text-section">{title}</p>
      {message && <p className="max-w-md text-sm text-pretty text-muted-foreground">{message}</p>}
    </div>
  );
}
