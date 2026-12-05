// Adapted from the employee sign-in illustration in letshyre-frontends.
import { BriefcaseBusiness, ClipboardCheck, Mic } from "lucide-react";
import { IconDot, Line, Panel, Rise, ScoreRing, Tick } from "./scene-svg";

const MATCHES = [80, 64, 72];

/** One interview, a scorecard, then roles that fit. */
export function CandidateScene() {
  const steps = [
    { cx: 76, cy: 326, icon: Mic, done: true },
    { cx: 240, cy: 204, icon: ClipboardCheck, done: true },
    { cx: 404, cy: 92, icon: BriefcaseBusiness, done: false },
  ];

  return (
    <svg viewBox="0 0 480 400" aria-hidden="true" className="max-h-[65vh] w-full overflow-visible">
      <path
        d="M76 326 C160 326 150 204 240 204 S330 92 404 92"
        pathLength={1}
        strokeWidth={2}
        strokeLinecap="round"
        className="auth-art-draw fill-none stroke-brand/45"
      />

      {steps.map(({ cx, cy, icon, done }, i) => (
        <Rise key={cx} wait={200 + i * 220}>
          <circle cx={cx} cy={cy} r={26} className="fill-card stroke-border" />
          {!done && (
            <circle
              cx={cx}
              cy={cy}
              r={32}
              strokeWidth={1.5}
              className="auth-art-float fill-none stroke-brand/50"
            />
          )}
          <IconDot cx={cx} cy={cy} r={19} icon={icon} />
          {done && <Tick cx={cx + 19} cy={cy - 19} r={9} wait={420 + i * 220} />}
        </Rise>
      ))}

      <Panel x={28} y={52} width={184} height={104} wait={500}>
        <ScoreRing cx={76} cy={104} r={28} value={82} />
        <Line x={120} y={86} width={70} strong />
        <Line x={120} y={102} width={54} />
        <Line x={120} y={116} width={62} />
      </Panel>

      <Panel x={268} y={240} width={188} height={124} wait={760}>
        {MATCHES.map((width, i) => (
          <g key={width}>
            <rect
              x={286}
              y={258 + i * 32}
              width={22}
              height={22}
              rx={7}
              className="fill-brand-muted"
            />
            <Line x={318} y={262 + i * 32} width={width} strong />
            <Line x={318} y={274 + i * 32} width={width - 24} />
          </g>
        ))}
        <Tick cx={432} cy={269} r={9} wait={1100} />
      </Panel>
    </svg>
  );
}
