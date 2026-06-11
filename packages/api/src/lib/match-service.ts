import { db } from "@prompt-dojo/db";
import {
  evaluations,
  matchTasks,
  matches,
  prompts,
  seats,
  tasks,
  type CriterionScores,
} from "@prompt-dojo/db/schema/game";
import { and, asc, eq, inArray } from "drizzle-orm";

import { computeBadges, pickDefaultSpotlightSeatId } from "./badges";
import { MATCH_TTL_HOURS } from "./constants";
import { getRemainingMs, isWritingExpired } from "./match-time";
import { scorePromptsBatch } from "./scoring";
import { generateSlug, generateToken } from "./slug";

export async function runEvaluationsForRound(matchId: string, roundIndex: number) {
  const [match] = await db.select().from(matches).where(eq(matches.id, matchId));
  if (!match) return;

  const roundTasks = await db
    .select({ task: tasks })
    .from(matchTasks)
    .innerJoin(tasks, eq(matchTasks.taskId, tasks.id))
    .where(and(eq(matchTasks.matchId, matchId), eq(matchTasks.roundIndex, roundIndex)));

  const task = roundTasks[0]?.task;
  if (!task) return;

  const roundPrompts = await db
    .select({
      prompt: prompts,
      seat: seats,
    })
    .from(prompts)
    .innerJoin(seats, eq(prompts.seatId, seats.id))
    .where(and(eq(prompts.matchId, matchId), eq(prompts.roundIndex, roundIndex)));

  const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  const promptIds = roundPrompts.map(({ prompt }) => prompt.id);
  const existingRows =
    promptIds.length === 0
      ? []
      : await db
          .select({ promptId: evaluations.promptId })
          .from(evaluations)
          .where(inArray(evaluations.promptId, promptIds));
  const evaluated = new Set(existingRows.map((row) => row.promptId));

  const pending = roundPrompts
    .filter(({ prompt }) => !evaluated.has(prompt.id))
    .map(({ prompt }) => ({ promptId: prompt.id, content: prompt.content }));

  if (pending.length === 0) return;

  const scored = await scorePromptsBatch({
    prompts: pending,
    taskTitle: task.title,
    taskBody: task.body,
    demoEvaluation: task.demoEvaluation,
    googleApiKey: googleKey,
  });

  await Promise.all(
    [...scored.entries()].map(async ([promptId, result]) => {
      await db.insert(evaluations).values({
        promptId,
        scores: result.scores,
        total: result.total,
        feedback: result.feedback,
        refinedPrompt: result.refinedPrompt,
        isDemoMode: result.isDemoMode,
      });
    }),
  );
}

export async function maybeAutoEndWriting(matchId: string) {
  const [match] = await db.select().from(matches).where(eq(matches.id, matchId));
  if (!match || match.status !== "writing" || match.pausedAt) return match;
  if (!isWritingExpired(match)) return match;

  await db
    .update(matches)
    .set({
      status: "evaluating",
      evaluationsStartedAt: new Date(),
      phaseStartedAt: new Date(),
    })
    .where(eq(matches.id, matchId));

  void runEvaluationsForRound(matchId, match.currentRoundIndex);

  const [updated] = await db.select().from(matches).where(eq(matches.id, matchId));
  return updated ?? match;
}

export async function createMatch(input: {
  taskIds: [string, string, string];
  writingDurationMinutes: 2 | 3 | 5;
}) {
  let slug = generateSlug();
  for (let i = 0; i < 5; i++) {
    const exists = await db.select().from(matches).where(eq(matches.slug, slug));
    if (exists.length === 0) break;
    slug = generateSlug();
  }

  const facilitatorToken = generateToken();
  const expiresAt = new Date(Date.now() + MATCH_TTL_HOURS * 60 * 60 * 1000);

  const [match] = await db
    .insert(matches)
    .values({
      slug,
      facilitatorToken,
      writingDurationMinutes: input.writingDurationMinutes,
      expiresAt,
    })
    .returning();

  if (!match) throw new Error("Failed to create match");

  await db.insert(matchTasks).values(
    input.taskIds.map((taskId, roundIndex) => ({
      matchId: match.id,
      taskId,
      roundIndex,
    })),
  );

  return match;
}

export async function getMatchBySlug(slug: string) {
  const [match] = await db.select().from(matches).where(eq(matches.slug, slug));
  return match ?? null;
}

export async function getRoundTask(matchId: string, roundIndex: number) {
  const rows = await db
    .select({ task: tasks })
    .from(matchTasks)
    .innerJoin(tasks, eq(matchTasks.taskId, tasks.id))
    .where(and(eq(matchTasks.matchId, matchId), eq(matchTasks.roundIndex, roundIndex)));
  return rows[0]?.task ?? null;
}

export async function buildMatchSnapshot(
  matchId: string,
  options: { seatId?: string; isFacilitator?: boolean },
) {
  const match = await maybeAutoEndWriting(matchId);
  if (!match) return null;

  const allSeats = await db
    .select()
    .from(seats)
    .where(eq(seats.matchId, matchId))
    .orderBy(asc(seats.createdAt));

  const roundIndex = match.currentRoundIndex;
  const task = await getRoundTask(matchId, roundIndex);

  const roundPrompts = await db
    .select({
      prompt: prompts,
      seat: seats,
      evaluation: evaluations,
    })
    .from(prompts)
    .innerJoin(seats, eq(prompts.seatId, seats.id))
    .leftJoin(evaluations, eq(evaluations.promptId, prompts.id))
    .where(and(eq(prompts.matchId, matchId), eq(prompts.roundIndex, roundIndex)));

  const allEvaluations = await db
    .select({
      prompt: prompts,
      seat: seats,
      evaluation: evaluations,
    })
    .from(prompts)
    .innerJoin(seats, eq(prompts.seatId, seats.id))
    .innerJoin(evaluations, eq(evaluations.promptId, prompts.id))
    .where(eq(prompts.matchId, matchId));

  const scoresVisible = match.status === "finished";

  const roundRankingRaw = roundPrompts
    .filter((r) => r.evaluation)
    .map((r) => ({
      seatId: r.seat.id,
      displayName: r.seat.displayName,
      total: r.evaluation!.total,
      scores: r.evaluation!.scores as CriterionScores,
      content: r.prompt.content,
    }))
    .sort((a, b) => b.total - a.total);

  const partidaTotals = new Map<string, { displayName: string; total: number }>();
  for (const row of allEvaluations) {
    const prev = partidaTotals.get(row.seat.id) ?? {
      displayName: row.seat.displayName,
      total: 0,
    };
    partidaTotals.set(row.seat.id, {
      displayName: row.seat.displayName,
      total: prev.total + row.evaluation.total,
    });
  }

  const partidaRankingRaw = [...partidaTotals.entries()]
    .map(([seatId, v]) => ({ seatId, displayName: v.displayName, total: v.total }))
    .sort((a, b) => b.total - a.total);

  const roundRanking = scoresVisible ? roundRankingRaw : [];
  const partidaRanking = scoresVisible ? partidaRankingRaw : [];

  const badges = scoresVisible ? computeBadges(roundRankingRaw) : [];

  const evalsComplete =
    match.status === "evaluating"
      ? roundPrompts.length > 0 &&
        roundPrompts.every((r) => r.evaluation != null)
      : false;

  const canSeeContent = (seatId: string) => {
    if (options.isFacilitator) {
      return match.status !== "writing" && match.status !== "lobby";
    }
    return options.seatId === seatId;
  };

  const livePresence =
    match.status === "writing" || match.status === "lobby"
      ? allSeats.map((s) => {
          const prompt = roundPrompts.find((r) => r.seat.id === s.id);
          const stale =
            !s.presenceAt || Date.now() - s.presenceAt.getTime() > 12_000;
          return {
            seatId: s.id,
            displayName: s.displayName,
            avatarKind: s.avatarKind,
            x: s.presenceX ?? 500,
            y: s.presenceY ?? 500,
            isTyping: match.status === "writing" && s.isTyping && !stale,
            charCount: prompt?.prompt.content.length ?? 0,
            isSelf: s.id === options.seatId,
          };
        })
      : [];

  const promptsView = roundPrompts.map((r) => ({
    seatId: r.seat.id,
    displayName: r.seat.displayName,
    content: canSeeContent(r.seat.id) ? r.prompt.content : "",
    isOwn: r.seat.id === options.seatId,
    evaluation:
      scoresVisible &&
      r.evaluation &&
      (options.isFacilitator || r.seat.id === options.seatId)
        ? {
            scores: r.evaluation.scores,
            total: r.evaluation.total,
            feedback: r.evaluation.feedback,
            refinedPrompt: r.evaluation.refinedPrompt,
            isDemoMode: r.evaluation.isDemoMode,
          }
        : null,
  }));

  const roundTasks = await db
    .select({ roundIndex: matchTasks.roundIndex, task: tasks })
    .from(matchTasks)
    .innerJoin(tasks, eq(matchTasks.taskId, tasks.id))
    .where(eq(matchTasks.matchId, matchId))
    .orderBy(asc(matchTasks.roundIndex));

  const taskTitleByRound = new Map(
    roundTasks.map((row) => [row.roundIndex, row.task.title]),
  );

  const myRoundResults =
    scoresVisible && options.seatId
      ? allEvaluations
          .filter((row) => row.seat.id === options.seatId)
          .map((row) => ({
            roundIndex: row.prompt.roundIndex,
            taskTitle:
              taskTitleByRound.get(row.prompt.roundIndex) ??
              `Rodada ${row.prompt.roundIndex + 1}`,
            content: row.prompt.content,
            evaluation: {
              scores: row.evaluation.scores,
              total: row.evaluation.total,
              feedback: row.evaluation.feedback,
              refinedPrompt: row.evaluation.refinedPrompt,
              isDemoMode: row.evaluation.isDemoMode,
            },
          }))
          .sort((a, b) => a.roundIndex - b.roundIndex)
      : [];

  let spotlight: {
    seatId: string;
    displayName: string | null;
    content: string;
    evaluation: NonNullable<(typeof promptsView)[0]["evaluation"]>;
  } | null = null;

  if (scoresVisible && match.spotlightSeatId) {
    const row = roundPrompts.find((r) => r.seat.id === match.spotlightSeatId);
    if (row?.evaluation) {
      spotlight = {
        seatId: row.seat.id,
        displayName: null,
        content: row.prompt.content,
        evaluation: {
          scores: row.evaluation.scores,
          total: row.evaluation.total,
          feedback: row.evaluation.feedback,
          refinedPrompt: row.evaluation.refinedPrompt,
          isDemoMode: row.evaluation.isDemoMode,
        },
      };
    }
  }

  return {
    match: {
      id: match.id,
      slug: match.slug,
      status: match.status,
      currentRoundIndex: match.currentRoundIndex,
      writingDurationMinutes: match.writingDurationMinutes,
      pausedAt: match.pausedAt?.toISOString() ?? null,
      remainingMs: getRemainingMs(match),
      expiresAt: match.expiresAt.toISOString(),
      phaseStartedAt: match.phaseStartedAt?.toISOString() ?? null,
    },
    task: task
      ? { id: task.id, title: task.title, body: task.body }
      : null,
    seats: allSeats.map((s) => ({
      id: s.id,
      displayName: s.displayName,
    })),
    seatCount: allSeats.length,
    livePresence,
    prompts: promptsView,
    roundRanking,
    partidaRanking,
    badges,
    evalsComplete,
    spotlight,
    spotlightKind: match.spotlightKind,
    myRoundResults,
  };
}

export async function ensureDefaultSpotlight(matchId: string) {
  const [match] = await db.select().from(matches).where(eq(matches.id, matchId));
  if (!match || match.spotlightSeatId) return;

  const roundPrompts = await db
    .select({
      seatId: seats.id,
      total: evaluations.total,
      content: prompts.content,
    })
    .from(prompts)
    .innerJoin(seats, eq(prompts.seatId, seats.id))
    .innerJoin(evaluations, eq(evaluations.promptId, prompts.id))
    .where(
      and(eq(prompts.matchId, matchId), eq(prompts.roundIndex, match.currentRoundIndex)),
    );

  const seatId = pickDefaultSpotlightSeatId(
    roundPrompts.map((p) => ({
      seatId: p.seatId,
      total: p.total,
      content: p.content,
    })),
    "worst",
  );

  if (seatId) {
    await db
      .update(matches)
      .set({ spotlightSeatId: seatId, spotlightKind: "worst" })
      .where(eq(matches.id, matchId));
  }
}

export async function finalizePromptsForRound(matchId: string, roundIndex: number) {
  const existing = await db
    .select()
    .from(prompts)
    .where(and(eq(prompts.matchId, matchId), eq(prompts.roundIndex, roundIndex)));

  const seatRows = await db.select().from(seats).where(eq(seats.matchId, matchId));

  for (const seat of seatRows) {
    const has = existing.find((p) => p.seatId === seat.id);
    if (!has) {
      await db.insert(prompts).values({
        matchId,
        seatId: seat.id,
        roundIndex,
        content: "",
      });
    }
  }
}