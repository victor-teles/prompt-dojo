import type { CriterionScores } from "@prompt-dojo/db/schema/game";

import { DANGER_SCORE_THRESHOLD } from "./constants";

export type BadgeKind =
  | "melhor_contexto"
  | "mais_claro"
  | "prompt_completo"
  | "prompt_perigoso";

export type BadgeAward = {
  kind: BadgeKind;
  label: string;
  seatId: string;
  displayName: string | null;
  anonymous: boolean;
  reason?: string;
};

const BADGE_LABELS: Record<BadgeKind, string> = {
  melhor_contexto: "Melhor Contexto",
  mais_claro: "Mais Claro",
  prompt_completo: "Prompt mais Completo",
  prompt_perigoso: "Prompt perigoso",
};

export function computeBadges(
  entries: Array<{
    seatId: string;
    displayName: string;
    total: number;
    scores: CriterionScores;
    content: string;
  }>,
): BadgeAward[] {
  const nonEmpty = entries.filter((e) => e.content.trim().length > 0);
  if (nonEmpty.length === 0) return [];

  const awards: BadgeAward[] = [];

  const bestContext = [...nonEmpty].sort((a, b) => b.scores.contexto - a.scores.contexto)[0]!;
  awards.push({
    kind: "melhor_contexto",
    label: BADGE_LABELS.melhor_contexto,
    seatId: bestContext.seatId,
    displayName: bestContext.displayName,
    anonymous: false,
  });

  const clearest = [...nonEmpty].sort((a, b) => b.scores.clareza - a.scores.clareza)[0]!;
  awards.push({
    kind: "mais_claro",
    label: BADGE_LABELS.mais_claro,
    seatId: clearest.seatId,
    displayName: clearest.displayName,
    anonymous: false,
  });

  const mostComplete = [...nonEmpty].sort((a, b) => b.total - a.total)[0]!;
  awards.push({
    kind: "prompt_completo",
    label: BADGE_LABELS.prompt_completo,
    seatId: mostComplete.seatId,
    displayName: mostComplete.displayName,
    anonymous: false,
  });

  const dangerCandidates = nonEmpty.filter((e) => {
    const ra = e.scores.restricoes + e.scores.criteriosAceitacao;
    const minRa = Math.min(...nonEmpty.map((x) => x.scores.restricoes + x.scores.criteriosAceitacao));
    return e.total < DANGER_SCORE_THRESHOLD || ra === minRa;
  });

  const danger = [...dangerCandidates].sort((a, b) => a.total - b.total)[0];
  if (danger) {
    const reason =
      danger.total < DANGER_SCORE_THRESHOLD
        ? `Pontuação total abaixo de ${DANGER_SCORE_THRESHOLD}`
        : "Restrições e critérios de aceitação insuficientes";
    awards.push({
      kind: "prompt_perigoso",
      label: BADGE_LABELS.prompt_perigoso,
      seatId: danger.seatId,
      displayName: null,
      anonymous: true,
      reason,
    });
  }

  return awards;
}

export function pickDefaultSpotlightSeatId(
  entries: Array<{ seatId: string; total: number; content: string }>,
  kind: "worst" | "best",
): string | null {
  const nonEmpty = entries.filter((e) => e.content.trim().length > 0);
  if (nonEmpty.length === 0) return null;
  const sorted = [...nonEmpty].sort((a, b) => (kind === "worst" ? a.total - b.total : b.total - a.total));
  return sorted[0]!.seatId;
}