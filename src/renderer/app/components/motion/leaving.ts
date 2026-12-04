import { useIsPresent } from "motion/react";

// While something plays its exit it is still in the page; this keeps focus, clicks and screen
// readers off it. Spread onto the element AnimatePresence is removing.
export const useLeavingProps = () => {
  const present = useIsPresent();
  return { inert: !present, "aria-hidden": present ? undefined : true } as const;
};
