import type { CriterionFeedback, CriterionScores } from "./schema/game";
import { tasks } from "./schema/game";
import { createDb } from "./index";

type DemoEval = {
  scores: CriterionScores;
  feedback: CriterionFeedback;
  refinedPrompt: string;
};

const PALESTRA_TASKS: Array<{
  slug: string;
  title: string;
  body: string;
  presetOrder: number;
  demoEvaluation: DemoEval;
}> = [
  {
    slug: "cadastro-usuario",
    title: "API de cadastro de usuário",
    presetOrder: 1,
    body: `Crie uma API endpoint para cadastrar usuários com validação de email e senha.`,
    demoEvaluation: {
      scores: {
        contexto: 19,
        objetivo: 20,
        restricoes: 19,
        exemplos: 10,
        criteriosAceitacao: 20,
        clareza: 5,
      },
      feedback: {
        contexto: "Stack e persistência bem definidas.",
        objetivo: "Endpoint e responsabilidades claros.",
        restricoes: "Validações e hash de senha explícitos.",
        exemplos: "Poderia incluir payload de exemplo.",
        criteriosAceitacao: "Critérios de aceite testáveis.",
        clareza: "Texto direto e organizado.",
      },
      refinedPrompt: `Estou criando uma API REST em Node.js com Fastify e PostgreSQL.
Implemente POST /users para cadastro de usuário com email e senha.
Valide formato de email e senha com mínimo 8 caracteres.
Armazene senha com bcrypt; email único no banco.
Retorne 201 com id e email (sem senha); 409 se email existir; 400 se inválido.
Inclua testes unitários para sucesso, email duplicado e payload inválido.
Estruture em controller, service e repository.`,
    },
  },
  {
    slug: "calculo-frete",
    title: "Função de cálculo de frete",
    presetOrder: 2,
    body: `Crie uma função de cálculo de frete para e-commerce.`,
    demoEvaluation: {
      scores: {
        contexto: 18,
        objetivo: 20,
        restricoes: 18,
        exemplos: 12,
        criteriosAceitacao: 18,
        clareza: 5,
      },
      feedback: {
        contexto: "Domínio e entradas bem descritos.",
        objetivo: "Função pura com regras de negócio.",
        restricoes: "Faixas de CEP e peso cobertos.",
        exemplos: "Exemplos numéricos ajudam.",
        criteriosAceitacao: "Casos limite listados.",
        clareza: "Boa estrutura.",
      },
      refinedPrompt: `Contexto: checkout em TypeScript.
Crie calculateShipping(weightKg, zipCode, isExpress) retornando centavos em número inteiro.
Regras: até 1kg e CEP capital = 1500; interior = 2200; acima de 1kg +500 por kg fracionado;
express multiplica por 1.5 arredondando para cima.
Lance erro para peso <= 0 ou CEP inválido (8 dígitos).
Inclua testes para capital, interior, express e inválidos.`,
    },
  },
  {
    slug: "reset-senha",
    title: "Endpoint de reset de senha",
    presetOrder: 3,
    body: `Você precisa pedir para uma IA criar um endpoint para reset de senha em uma API Node.js.`,
    demoEvaluation: {
      scores: {
        contexto: 19,
        objetivo: 20,
        restricoes: 19,
        exemplos: 10,
        criteriosAceitacao: 20,
        clareza: 5,
      },
      feedback: {
        contexto: "Stack e ameaças de segurança citadas.",
        objetivo: "Fluxo de request de reset claro.",
        restricoes: "Anti-enumeração e token com hash.",
        exemplos: "Mock de email adequado.",
        criteriosAceitacao: "Testes cobrindo casos críticos.",
        clareza: "Excelente organização.",
      },
      refinedPrompt: `Estou criando uma API em Node.js com Fastify e PostgreSQL.
Implemente POST /auth/password-reset/request para solicitar reset de senha.
Receba email, valide formato e sempre retorne resposta genérica para evitar enumeração.
Se usuário existir, gere token seguro com expiração de 30 minutos e salve hash no banco.
Não envie email real; use EmailProvider mockado.
Critérios: 200 mesmo se email não existir; validar email; token nunca em texto puro;
testes para usuário existente, inexistente e email inválido; controller/service/repository.`,
    },
  },
  {
    slug: "paginacao-listagem",
    title: "Listagem paginada",
    presetOrder: 4,
    body: `Implemente listagem paginada de produtos em uma API REST.`,
    demoEvaluation: {
      scores: {
        contexto: 17,
        objetivo: 19,
        restricoes: 17,
        exemplos: 11,
        criteriosAceitacao: 17,
        clareza: 4,
      },
      feedback: {
        contexto: "Bom contexto de API.",
        objetivo: "Paginação especificada.",
        restricoes: "Limites de page size.",
        exemplos: "Query params exemplificados.",
        criteriosAceitacao: "Metadados de paginação.",
        clareza: "Claro.",
      },
      refinedPrompt: `API Express + PostgreSQL. GET /products com page (default 1) e limit (default 20, max 100).
Retorne { items, page, limit, total, totalPages }. Ordene por createdAt desc.
Valide page >= 1 e limit dentro do intervalo; 400 se inválido.`,
    },
  },
  {
    slug: "rate-limit",
    title: "Middleware de rate limit",
    presetOrder: 5,
    body: `Adicione rate limiting em uma API Express.`,
    demoEvaluation: {
      scores: {
        contexto: 16,
        objetivo: 18,
        restricoes: 18,
        exemplos: 8,
        criteriosAceitacao: 16,
        clareza: 4,
      },
      feedback: {
        contexto: "Contexto de API presente.",
        objetivo: "Middleware definido.",
        restricoes: "Limites por IP.",
        exemplos: "Faltam exemplos de headers.",
        criteriosAceitacao: "Respostas 429 cobertas.",
        clareza: "Ok.",
      },
      refinedPrompt: `Express API: middleware rate limit 100 req/15min por IP em rotas /api/*.
Responda 429 com Retry-After. Use store em memória no MVP; header X-RateLimit-Remaining.`,
    },
  },
];

export async function seedPalestraTasks() {
  const db = createDb();
  for (const t of PALESTRA_TASKS) {
    await db
      .insert(tasks)
      .values({
        slug: t.slug,
        title: t.title,
        body: t.body,
        palestraPreset: true,
        presetOrder: t.presetOrder,
        demoMode: true,
        demoEvaluation: t.demoEvaluation,
      })
      .onConflictDoNothing({ target: tasks.slug });
  }
}