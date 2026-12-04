import { useEffect, useState } from "react";

// Pages a candidate returns to often should not replay their entrance, so each entrance
// plays once per app run, by id.
const played = new Set<string>();

export const useFirstTime = (id: string): boolean => {
  const [first] = useState(() => !played.has(id));
  useEffect(() => {
    played.add(id);
  }, [id]);
  return first;
};
