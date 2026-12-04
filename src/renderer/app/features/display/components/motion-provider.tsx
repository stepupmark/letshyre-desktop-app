import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LazyMotion, MotionConfig, domMax } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { subscribe } from "@/lib/ipc-client";
import { duration, easeOut } from "@/lib/motion";
import { motionQuery } from "../queries/display.queries";

// Every window's motion settings. Windows' "Animation effects" setting always counts; the
// candidate's own "Reduce motion" choice turns movement off on top of it. CSS reads the same
// choice from data-reduce-motion on <html>.
export function MotionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const reduced = useQuery(motionQuery()).data === "reduced";

  useEffect(
    () =>
      subscribe("motion.changed", ({ preference }) =>
        queryClient.setQueryData(motionQuery().queryKey, preference),
      ),
    [queryClient],
  );

  useEffect(() => {
    document.documentElement.toggleAttribute("data-reduce-motion", reduced);
  }, [reduced]);

  // domMax because layout and shared-element animations need it; strict keeps the heavier
  // motion.* components out, so use m.* everywhere.
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig
        reducedMotion={reduced ? "always" : "user"}
        transition={{ duration: duration.base, ease: easeOut }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
