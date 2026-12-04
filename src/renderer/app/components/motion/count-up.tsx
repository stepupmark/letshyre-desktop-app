import { animate, useReducedMotionConfig } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { duration, easeOut } from "@/lib/motion";

type CountUpProps = {
  value: number;
  // Seconds; the score reveal uses the default, small counters something shorter.
  seconds?: number;
  delay?: number;
  format?: (value: number) => string;
  className?: string;
};

// A number that counts to its value, from 0 the first time and from the last value after.
// Screen readers get the final value only; with reduced motion it simply appears.
export function CountUp({
  value,
  seconds = duration.moment,
  delay = 0,
  format = String,
  className,
}: CountUpProps) {
  const shown = useRef<HTMLSpanElement>(null);
  // What is on screen now, so a changed value counts on from there.
  const from = useRef(0);
  const reduced = useReducedMotionConfig();
  // The effect owns the text after the first render, so a re-render mid-count never resets it.
  const [firstText] = useState(() => format(reduced ? value : 0));

  const show = useEffectEvent((next: number) => {
    from.current = next;
    if (shown.current) shown.current.textContent = format(next);
  });

  useEffect(() => {
    if (reduced) {
      show(value);
      return undefined;
    }
    const controls = animate(from.current, value, {
      duration: seconds,
      delay,
      ease: easeOut,
      onUpdate: (latest) => show(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, seconds, delay, reduced]);

  return (
    <span className={className}>
      <span aria-hidden ref={shown} className="tabular-nums">
        {firstText}
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
