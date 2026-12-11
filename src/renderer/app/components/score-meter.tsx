export function ScoreMeter({
  label,
  value,
  unavailable,
}: {
  label: string;
  value: number | null;
  unavailable: string;
}) {
  const percent = value === null ? null : Math.round(value);

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-sm">
      <span className="wrap-anywhere">{label}</span>
      <span className="font-semibold tabular-nums">
        {percent === null ? unavailable : `${percent}%`}
      </span>
      {percent !== null && (
        <div aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
          />
        </div>
      )}
    </li>
  );
}
