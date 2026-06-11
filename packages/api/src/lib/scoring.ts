import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { CriterionFeedback, CriterionScores } from "@prompt-dojo/db/schema/game";
import { generateObject } from "ai";
import { z } from "zod";

import {
  CRITERION_MAX,
  EVAL_BATCH_TIMEOUT_MAX_MS,
  EVAL_BATCH_TIMEOUT_PER_PROMPT_MS,
  EVAL_MODEL,
  EVAL_TIMEOUT_MS,
} from "./constants";

export type EvaluationResult = {
  scores: CriterionScores;
  feedback: CriterionFeedback;
  refinedPrompt: string;
  total: number;
  isDemoMode: boolean;
};

export type PromptToScore = {
  promptId: string;
  content: string;
};

const ZERO_SCORES: CriterionScores = {
  contexto: 0,
  objetivo: 0,
  restricoes: 0,
  exemplos: 0,
  criteriosAceitacao: 0,
  clareza: 0,
};

const ZERO_FEEDBACK: CriterionFeedback = {
  contexto: "Nenhum prompt enviado.",
  objetivo: "Nenhum prompt enviado.",
  restricoes: "Nenhum prompt enviado.",
  exemplos: "Nenhum prompt enviado.",
  criteriosAceitacao: "Nenhum prompt enviado.",
  clareza: "Nenhum prompt enviado.",
};

const singleEvaluationSchema = z.object({
  scores: z.object({
    contexto: z.number(),
    objetivo: z.number(),
    restricoes: z.number(),
    exemplos: z.number(),
    criteriosAceitacao: z.number(),
    clareza: z.number(),
  }),
  feedback: z.object({
    contexto: z.string(),
    objetivo: z.string(),
    restricoes: z.string(),
    exemplos: z.string(),
    criteriosAceitacao: z.string(),
    clareza: z.string(),
  }),
  refinedPrompt: z.string(),
});

const batchEvaluationSchema = z.object({
  evaluations: z.array(
    z.object({
      promptId: z.string(),
      scores: singleEvaluationSchema.shape.scores,
      feedback: singleEvaluationSchema.shape.feedback,
      refinedPrompt: z.string(),
    }),
  ),
});

export function clamp(n: number, max: number) {
  return Math.max(0, Math.min(max, Math.round(n)));
}

export function totalFromScores(scores: CriterionScores) {
  return Object.entries(scores).reduce((sum, [, v]) => sum + v, 0);
}

function normalizeScores(scores: CriterionScores): CriterionScores {
  return {
    contexto: clamp(scores.contexto, CRITERION_MAX.contexto),
    objetivo: clamp(scores.objetivo, CRITERION_MAX.objetivo),
    restricoes: clamp(scores.restricoes, CRITERION_MAX.restricoes),
    exemplos: clamp(scores.exemplos, CRITERION_MAX.exemplos),
    criteriosAceitacao: clamp(scores.criteriosAceitacao, CRITERION_MAX.criteriosAceitacao),
    clareza: clamp(scores.clareza, CRITERION_MAX.clareza),
  };
}

function emptyEvaluation(taskBody: string): EvaluationResult {
  return {
    scores: ZERO_SCORES,
    feedback: ZERO_FEEDBACK,
    refinedPrompt: buildRefinedPrompt("", taskBody, ZERO_FEEDBACK),
    total: 0,
    isDemoMode: false,
  };
}

function finalizeEvaluation(
  raw: z.infer<typeof singleEvaluationSchema>,
  content: string,
  taskBody: string,
): EvaluationResult {
  const scores = normalizeScores(raw.scores as CriterionScores);
  const feedback = raw.feedback as CriterionFeedback;
  const refinedPrompt =
    raw.refinedPrompt.trim() || buildRefinedPrompt(content, taskBody, feedback);

  return {
    scores,
    feedback,
    refinedPrompt,
    total: totalFromScores(scores),
    isDemoMode: false,
  };
}

function resolveLocalEvaluation(
  content: string,
  taskBody: string,
  demoEvaluation: unknown | null,
): EvaluationResult {
  if (demoEvaluation && typeof demoEvaluation === "object") {
    const demo = demoEvaluation as EvaluationResult;
    const adjusted = heuristicScore(content, taskBody);
    return {
      ...adjusted,
      isDemoMode: true,
      refinedPrompt: demo.refinedPrompt ?? adjusted.refinedPrompt,
    };
  }

  return heuristicScore(content, taskBody);
}

function taskKeywords(taskBody: string): string[] {
  return taskBody
    .toLowerCase()
    .split(/[^a-z0-9áàâãéêíóôõúç]+/i)
    .filter((w) => w.length >= 4)
    .slice(0, 12);
}

function countMatches(text: string, patterns: RegExp[]) {
  return patterns.reduce((n, p) => (p.test(text) ? n + 1 : n), 0);
}

function hasSections(text: string) {
  return /^#{1,3}\s|^\*\*|^[-*]\s/m.test(text) || /\n\n/.test(text);
}

export function heuristicScore(content: string, taskBody: string): EvaluationResult {
  const text = content.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean).length;
  const keywords = taskKeywords(taskBody);
  const keywordHits = keywords.filter((k) => text.includes(k)).length;
  const keywordCoverage = keywords.length > 0 ? keywordHits / keywords.length : 0;

  const stackPatterns = [
    /node|fastify|express|nestjs|postgres|typescript|api|react|next\.?js|drizzle|prisma/,
    /docker|kubernetes|redis|mongodb|graphql|trpc|supabase/,
  ];
  const validationPatterns = [
    /valida|validation|schema|zod|yup|email|senha|password|input/,
    /tipo|type|interface|enum/,
  ];
  const securityPatterns = [
    /hash|bcrypt|argon|token|jwt|segur|auth|enumera|expira|rate.?limit|csrf|xss|sql.?inject/,
  ];
  const testPatterns = [/test|jest|vitest|unitário|unitario|e2e|coverage|assert/];
  const acceptancePatterns = [
    /critério|criterio|aceitação|aceitacao|deve |must |should |given|when|then/,
    /retorna|return|status\s*\d{3}|http/,
  ];
  const structurePatterns = [
    /controller|service|repository|endpoint|route|handler|middleware|post |get |put |patch |delete /,
    /implement|crie|criar|refator|adicion/,
  ];
  const examplePatterns = [
    /exemplo|example|payload|input:|output:|json|curl|request|response|caso de uso/,
  ];

  const stackHits = countMatches(text, stackPatterns);
  const validationHits = countMatches(text, validationPatterns);
  const securityHits = countMatches(text, securityPatterns);
  const testHits = countMatches(text, testPatterns);
  const acceptanceHits = countMatches(text, acceptancePatterns);
  const structureHits = countMatches(text, structurePatterns);
  const exampleHits = countMatches(text, examplePatterns);

  const genericPenalty =
    words < 15 ? 6 : words < 30 && keywordCoverage < 0.15 && stackHits === 0 ? 4 : 0;

  const contexto = clamp(
    4 +
      stackHits * 4 +
      Math.round(keywordCoverage * 8) +
      (words > 50 ? 2 : 0) -
      genericPenalty,
    CRITERION_MAX.contexto,
  );

  const objetivo = clamp(
    5 +
      structureHits * 4 +
      Math.round(keywordCoverage * 6) +
      (/\b(objetivo|meta|entregável|entregavel|tarefa)\b/.test(text) ? 2 : 0) -
      genericPenalty,
    CRITERION_MAX.objetivo,
  );

  const restricoes = clamp(
    3 +
      validationHits * 4 +
      securityHits * 4 +
      (words > 40 ? 2 : 0) -
      (validationHits === 0 && securityHits === 0 ? 2 : 0),
    CRITERION_MAX.restricoes,
  );

  const exemplos = clamp(
    exampleHits * 5 + (words > 60 && exampleHits > 0 ? 2 : 0),
    CRITERION_MAX.exemplos,
  );

  const criteriosAceitacao = clamp(
    3 +
      acceptanceHits * 4 +
      testHits * 3 +
      (/\d+\.\s/.test(content) ? 2 : 0),
    CRITERION_MAX.criteriosAceitacao,
  );

  const clareza = clamp(
    (words > 80 ? 2 : words > 40 ? 1 : 0) +
      (hasSections(content) ? 2 : words > 25 ? 1 : 0) +
      (words < 12 ? -1 : 0),
    CRITERION_MAX.clareza,
  );

  const scores: CriterionScores = {
    contexto,
    objetivo,
    restricoes,
    exemplos,
    criteriosAceitacao,
    clareza,
  };

  const feedback: CriterionFeedback = {
    contexto:
      contexto >= 14
        ? "Contexto técnico e alinhamento com a tarefa estão sólidos."
        : keywordCoverage >= 0.3
          ? "Contexto parcial — detalhe stack, ambiente e escopo."
          : "Faltou stack, ambiente ou escopo do projeto.",
    objetivo:
      objetivo >= 14
        ? "Objetivo e entregável claros."
        : structureHits > 0
          ? "Objetivo presente, mas poderia ser mais específico."
          : "Objetivo vago — especifique endpoint, módulo ou função.",
    restricoes:
      restricoes >= 14
        ? "Restrições relevantes (validação, segurança, regras) presentes."
        : validationHits > 0 || securityHits > 0
          ? "Algumas restrições citadas; amplie validações e segurança."
          : "Faltou validação, segurança ou regras de negócio.",
    exemplos:
      exemplos >= 10
        ? "Exemplos concretos de entrada/saída incluídos."
        : exampleHits > 0
          ? "Exemplos superficiais — adicione payloads ou casos reais."
          : "Adicione exemplos de entrada/saída.",
    criteriosAceitacao:
      criteriosAceitacao >= 14
        ? "Critérios de aceitação ou testes bem definidos."
        : acceptanceHits > 0 || testHits > 0
          ? "Critérios parciais — torne-os testáveis e verificáveis."
          : "Faltam critérios de aceitação testáveis.",
    clareza:
      clareza >= 4
        ? "Texto legível, organizado e fácil de seguir."
        : words > 20
          ? "Legível, mas poderia usar seções ou listas."
          : "Prompt curto demais para clareza total.",
  };

  const refinedPrompt = buildRefinedPrompt(content, taskBody, feedback);

  return {
    scores,
    feedback,
    refinedPrompt,
    total: totalFromScores(scores),
    isDemoMode: false,
  };
}

function buildRefinedPrompt(
  content: string,
  taskBody: string,
  feedback: CriterionFeedback,
): string {
  const gaps = Object.entries(feedback)
    .filter(
      ([, msg]) =>
        msg.startsWith("Falt") || msg.includes("parcial") || msg.includes("superficial"),
    )
    .map(([, msg]) => `- ${msg}`)
    .join("\n");

  if (!content.trim()) {
    return `Contexto: [descreva stack e projeto]\n\nTarefa: ${taskBody}\n\nRequisitos:\n- [liste validações]\n- [segurança]\n\nCritérios de aceitação:\n- [casos testáveis]`;
  }

  return `${content.trim()}\n\n---\nSugestões de melhoria:\n${gaps || "- Refinar critérios de aceitação e exemplos."}`;
}

const RUBRIC_SYSTEM = `Você é um avaliador rigoroso de prompts para tarefas de coding com IA.
Avalie cada prompt em relação à tarefa usando esta rubrica (máximos por critério):
- contexto (0-20): stack, ambiente, escopo e alinhamento com a tarefa
- objetivo (0-20): entregável claro (endpoint, módulo, função)
- restricoes (0-20): validações, segurança, regras de negócio
- exemplos (0-15): payloads, casos de uso, entrada/saída concretos
- criteriosAceitacao (0-20): critérios testáveis, status HTTP, testes
- clareza (0-5): organização, seções, legibilidade

Regras:
- Seja consistente: prompts medianos ficam entre 45-65; fortes acima de 75; fracos abaixo de 40.
- Compare os prompts entre si para manter o ranking justo e coerente.
- Penalize prompts genéricos que ignoram detalhes da tarefa.
- Não infle notas por volume de texto sem substância.
- Feedback: uma frase objetiva por critério, em português.
- refinedPrompt: versão melhorada do prompt em português, mantendo a intenção do jogador.
- Retorne exatamente uma avaliação por promptId informado.`;

function batchTimeoutMs(promptCount: number) {
  return Math.min(
    EVAL_BATCH_TIMEOUT_MAX_MS,
    EVAL_TIMEOUT_MS + promptCount * EVAL_BATCH_TIMEOUT_PER_PROMPT_MS,
  );
}

function buildBatchPrompt(
  taskTitle: string,
  taskBody: string,
  prompts: PromptToScore[],
) {
  const blocks = prompts
    .map(
      (p, index) =>
        `[${index + 1}] promptId: ${p.promptId}\n${p.content.trim() || "(vazio)"}`,
    )
    .join("\n\n");

  return `Tarefa: ${taskTitle}\n${taskBody}\n\nAvalie todos os prompts abaixo. Use os promptId exatos na resposta.\n\n${blocks}`;
}

export async function scorePromptsBatch(options: {
  prompts: PromptToScore[];
  taskTitle: string;
  taskBody: string;
  demoEvaluation: unknown | null;
  googleApiKey?: string;
}): Promise<Map<string, EvaluationResult>> {
  const results = new Map<string, EvaluationResult>();

  for (const prompt of options.prompts) {
    if (!prompt.content.trim()) {
      results.set(prompt.promptId, emptyEvaluation(options.taskBody));
    }
  }

  const toScore = options.prompts.filter((p) => p.content.trim());
  if (toScore.length === 0) return results;

  if (options.googleApiKey) {
    try {
      const aiResults = await scoreBatchWithGemini({
        prompts: toScore,
        taskTitle: options.taskTitle,
        taskBody: options.taskBody,
        googleApiKey: options.googleApiKey,
      });

      for (const prompt of toScore) {
        const aiResult = aiResults.get(prompt.promptId);
        results.set(
          prompt.promptId,
          aiResult ??
            resolveLocalEvaluation(prompt.content, options.taskBody, options.demoEvaluation),
        );
      }

      return results;
    } catch {
      // fall through to local fallback for the whole batch
    }
  }

  for (const prompt of toScore) {
    results.set(
      prompt.promptId,
      resolveLocalEvaluation(prompt.content, options.taskBody, options.demoEvaluation),
    );
  }

  return results;
}

async function scoreBatchWithGemini(options: {
  prompts: PromptToScore[];
  taskTitle: string;
  taskBody: string;
  googleApiKey: string;
}): Promise<Map<string, EvaluationResult>> {
  const { object } = await generateObject({
    model: createGoogleGenerativeAI({ apiKey: options.googleApiKey })(EVAL_MODEL),
    schema: batchEvaluationSchema,
    system: RUBRIC_SYSTEM,
    prompt: buildBatchPrompt(options.taskTitle, options.taskBody, options.prompts),
    temperature: 0.2,
    abortSignal: AbortSignal.timeout(batchTimeoutMs(options.prompts.length)),
  });

  const results = new Map<string, EvaluationResult>();
  const contentById = new Map(options.prompts.map((p) => [p.promptId, p.content]));

  for (const item of object.evaluations) {
    const content = contentById.get(item.promptId);
    if (!content) continue;

    results.set(
      item.promptId,
      finalizeEvaluation(item, content, options.taskBody),
    );
  }

  return results;
}

export async function scorePrompt(options: {
  content: string;
  taskTitle: string;
  taskBody: string;
  demoEvaluation: unknown | null;
  googleApiKey?: string;
}): Promise<EvaluationResult> {
  const promptId = "__single__";
  const results = await scorePromptsBatch({
    prompts: [{ promptId, content: options.content }],
    taskTitle: options.taskTitle,
    taskBody: options.taskBody,
    demoEvaluation: options.demoEvaluation,
    googleApiKey: options.googleApiKey,
  });

  return results.get(promptId) ?? emptyEvaluation(options.taskBody);
}
