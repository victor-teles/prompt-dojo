import type { matches } from "@prompt-dojo/db/schema/game";

type MatchRow = typeof matches.$inferSelect;

export function writingDurationMs(match: MatchRow) {
  return match.writingDurationMinutes * 60_000 + match.extraWritingMs;
}

export function getRemainingMs(match: MatchRow, now = Date.now()): number | null {
  if (match.status !== "writing" || !match.phaseStartedAt) return null;
  if (match.pausedAt && match.pauseRemainingMs != null) {
    return match.pauseRemainingMs;
  }
  const started = match.phaseStartedAt.getTime();
  const elapsed = now - started;
  return Math.max(0, writingDurationMs(match) - elapsed);
}

export function isWritingExpired(match: MatchRow, now = Date.now()) {
  const remaining = getRemainingMs(match, now);
  return remaining !== null && remaining <= 0;
}