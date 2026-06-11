export function TimerDisplay({ remainingMs }: { remainingMs: number | null }) {
  if (remainingMs == null) return null;
  const totalSec = Math.ceil(remainingMs / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const urgent = totalSec <= 30;

  return (
    <div
      className={`font-mono text-3xl tabular-nums tracking-tight ${urgent ? "text-destructive" : "text-foreground"}`}
    >
      {String(min).padStart(2, "0")}:{String(sec).padStart(2, "0")}
    </div>
  );
}