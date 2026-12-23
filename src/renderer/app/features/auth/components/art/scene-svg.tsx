import { cn } from "@/lib/cn";
import { Check, type LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

type SceneStyle = CSSProperties & { "--art-delay"?: string; "--ring"?: number };

const delay = (ms = 0): SceneStyle => ({ "--art-delay": `${ms}ms` });

/** A surface in a scene; it rises into place after `wait` ms. */
export function Panel({
  x,
  y,
  width,
  height,
  wait,
  children,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  wait?: number;
  children?: ReactNode;
}) {
  return (
    <g className="auth-art-settle" style={delay(wait)}>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={16}
        className="fill-card stroke-border drop-shadow-md"
      />
      {children}
    </g>
  );
}

export function Line({
  x,
  y,
  width,
  strong = false,
}: {
  x: number;
  y: number;
  width: number;
  strong?: boolean;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={strong ? 7 : 6}
      rx={3}
      className={strong ? "fill-foreground/55" : "fill-muted-foreground/25"}
    />
  );
}

export function IconDot({
  cx,
  cy,
  r = 18,
  icon: Icon,
  className,
}: {
  cx: number;
  cy: number;
  r?: number;
  icon: LucideIcon;
  className?: string;
}) {
  const size = r * 1.05;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} className={cn("fill-brand-muted", className)} />
      <Icon
        x={cx - size / 2}
        y={cy - size / 2}
        width={size}
        height={size}
        strokeWidth={2}
        className="text-brand-text"
      />
    </g>
  );
}

export function Tick({
  cx,
  cy,
  r = 12,
  wait,
  className,
}: {
  cx: number;
  cy: number;
  r?: number;
  wait?: number;
  className?: string;
}) {
  const size = r * 1.1;
  return (
    <g className={cn("auth-art-pop", className)} style={delay(wait)}>
      <circle cx={cx} cy={cy} r={r} className="fill-primary stroke-card" strokeWidth={2} />
      <Check
        x={cx - size / 2}
        y={cy - size / 2}
        width={size}
        height={size}
        strokeWidth={3}
        className="text-primary-foreground"
      />
    </g>
  );
}

/** An interview score, the arc filling on arrival. */
export function ScoreRing({
  cx,
  cy,
  r,
  value,
}: {
  cx: number;
  cy: number;
  r: number;
  value: number;
}) {
  const arc = value / 100;
  const style: SceneStyle = { "--ring": arc };
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} strokeWidth={6} className="fill-none stroke-muted" />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        strokeWidth={6}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={`${arc} 1`}
        transform={`rotate(-90 ${cx} ${cy})`}
        className="auth-art-ring-fill fill-none stroke-brand"
        style={style}
      />
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={17}
        className="fill-foreground font-figures font-semibold"
      >
        {value}
      </text>
    </g>
  );
}

/** Anything else in a scene that should rise in after `wait` ms. */
export function Rise({
  wait,
  className,
  children,
}: {
  wait?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <g className={cn("auth-art-settle", className)} style={delay(wait)}>
      {children}
    </g>
  );
}
