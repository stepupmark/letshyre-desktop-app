import { useQueryClient } from "@tanstack/react-query";
import { Link, type LinkProps } from "react-router";
import type { ScorecardItem } from "@shared/scorecard/scorecard.schema";
import { scorecardQuery } from "../queries/account.queries";

// Starts loading the card as soon as the pointer or focus lands on its link.
export function CardLink({ item, ...props }: { item: ScorecardItem } & Omit<LinkProps, "to">) {
  const client = useQueryClient();
  const prefetch = () => void client.query(scorecardQuery(item.id)).catch(() => undefined);
  return (
    <Link
      {...props}
      to={`/scorecards/${encodeURIComponent(item.id)}`}
      onPointerEnter={(event) => {
        prefetch();
        props.onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        prefetch();
        props.onFocus?.(event);
      }}
    />
  );
}
