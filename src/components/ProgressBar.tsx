interface ProgressBarProps {
  percent: number;
  label: string;
}

export function ProgressBar({ percent, label }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div className="space-y-2" aria-live="polite">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#e6edf6]">{label}</span>
        <span className="font-mono text-[#00e5ff] tabular-nums">{clamped}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#1a2433]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] to-[#8b5cf6] transition-transform duration-150 ease-out origin-left"
          style={{ transform: `scaleX(${clamped / 100})` }}
        />
      </div>
    </div>
  );
}
