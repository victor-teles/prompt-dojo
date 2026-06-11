import { describe, expect, test } from "bun:test";

import { CRITERION_MAX } from "./constants";
import { clamp, heuristicScore, scorePrompt, scorePromptsBatch, totalFromScores } from "./scoring";

describe("clamp", () => {
  test("clamps to max and rounds", () => {
    expect(clamp(25.6, 20)).toBe(20);
    expect(clamp(-3, 20)).toBe(0);
    expect(clamp(12.4, 20)).toBe(12);
  });
});

describe("totalFromScores", () => {
  test("sums all criteria", () => {
    const scores = {
      contexto: 10,
      objetivo: 15,
      restricoes: 8,
      exemplos: 5,
      criteriosAceitacao: 12,
      clareza: 3,
    };
    expect(totalFromScores(scores)).toBe(53);
  });
});

describe("heuristicScore", () => {
  const taskBody =
    "Implemente endpoint POST /auth/login com Fastify, validação de email e senha, hash bcrypt e testes unitários.";

  test("returns zero for empty content via scorePrompt", async () => {
    const result = await scorePrompt({
      content: "   ",
      taskTitle: "Login",
      taskBody,
      demoEvaluation: null,
    });
    expect(result.total).toBe(0);
    expect(result.scores.contexto).toBe(0);
  });

  test("scores generic prompt lower than detailed prompt", () => {
    const generic = heuristicScore("Faça um login", taskBody);
    const detailed = heuristicScore(
      `Contexto: API Fastify + Postgres + TypeScript.

Objetivo: implementar POST /auth/login.

Restrições:
- validar email e senha com Zod
- hash bcrypt, token JWT com expiração
- rate limit contra enumeração

Exemplos:
- input: { "email": "a@b.com", "password": "secret" }
- output: 200 { "token": "..." }

Critérios de aceitação:
- retorna 401 para credenciais inválidas
- testes unitários com vitest`,
      taskBody,
    );
    expect(detailed.total).toBeGreaterThan(generic.total);
  });

  test("respects criterion maximums", () => {
    const result = heuristicScore("x ".repeat(200), taskBody);
    expect(result.scores.contexto).toBeLessThanOrEqual(CRITERION_MAX.contexto);
    expect(result.scores.objetivo).toBeLessThanOrEqual(CRITERION_MAX.objetivo);
    expect(result.scores.restricoes).toBeLessThanOrEqual(CRITERION_MAX.restricoes);
    expect(result.scores.exemplos).toBeLessThanOrEqual(CRITERION_MAX.exemplos);
    expect(result.scores.criteriosAceitacao).toBeLessThanOrEqual(CRITERION_MAX.criteriosAceitacao);
    expect(result.scores.clareza).toBeLessThanOrEqual(CRITERION_MAX.clareza);
    expect(result.total).toBe(totalFromScores(result.scores));
  });

  test("falls back locally when no API key", async () => {
    const result = await scorePrompt({
      content: "Implemente login com validação e testes",
      taskTitle: "Login",
      taskBody,
      demoEvaluation: null,
    });
    expect(result.total).toBeGreaterThan(0);
    expect(result.isDemoMode).toBe(false);
    expect(result.refinedPrompt.length).toBeGreaterThan(0);
  });

  test("scores multiple prompts locally in one batch call", async () => {
    const results = await scorePromptsBatch({
      prompts: [
        { promptId: "a", content: "Faça um login" },
        {
          promptId: "b",
          content:
            "Implemente POST /auth/login com validação Zod, bcrypt, JWT e testes vitest.",
        },
      ],
      taskTitle: "Login",
      taskBody,
      demoEvaluation: null,
    });

    expect(results.size).toBe(2);
    expect(results.get("b")!.total).toBeGreaterThan(results.get("a")!.total);
  });

  test("handles empty prompts in batch", async () => {
    const results = await scorePromptsBatch({
      prompts: [
        { promptId: "empty", content: "   " },
        { promptId: "filled", content: "Implemente login com validação e testes" },
      ],
      taskTitle: "Login",
      taskBody,
      demoEvaluation: null,
    });

    expect(results.get("empty")!.total).toBe(0);
    expect(results.get("filled")!.total).toBeGreaterThan(0);
  });
});
