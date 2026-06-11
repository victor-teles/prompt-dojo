export const MAX_SEATS = 30;
export const DANGER_SCORE_THRESHOLD = 40;
export const EVAL_TIMEOUT_MS = 30_000;
export const EVAL_BATCH_TIMEOUT_MAX_MS = 120_000;
export const EVAL_BATCH_TIMEOUT_PER_PROMPT_MS = 2_000;
export const MATCH_TTL_HOURS = 24;
export const EVAL_MODEL = "gemini-2.5-pro";

export const CRITERION_MAX = {
  contexto: 20,
  objetivo: 20,
  restricoes: 20,
  exemplos: 15,
  criteriosAceitacao: 20,
  clareza: 5,
} as const;

export const CRITERION_LABELS: Record<keyof typeof CRITERION_MAX, string> = {
  contexto: "Contexto",
  objetivo: "Objetivo",
  restricoes: "Restrições",
  exemplos: "Exemplos",
  criteriosAceitacao: "Critérios de aceitação",
  clareza: "Clareza",
};