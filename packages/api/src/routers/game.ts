import { db } from "@prompt-dojo/db";
import { evaluations, matches, prompts, seats, tasks } from "@prompt-dojo/db/schema/game";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { AVATAR_KINDS, isAvatarKind, randomAvatarKind } from "../lib/avatars";
import { pickUniqueDisplayName } from "../lib/display-names";

function spawnPosition(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return {
    presenceX: 200 + (Math.abs(hash) % 600),
    presenceY: 150 + (Math.abs(hash >> 8) % 500),
  };
}
import { pickDefaultSpotlightSeatId } from "../lib/badges";
import { MAX_SEATS } from "../lib/constants";
import { generateToken } from "../lib/slug";
import {
  buildMatchSnapshot,
  createMatch,
  ensureDefaultSpotlight,
  finalizePromptsForRound,
  getMatchBySlug,
  maybeAutoEndWriting,
  runEvaluationsForRound,
} from "../lib/match-service";
import { getRemainingMs, writingDurationMs } from "../lib/match-time";
import { publicProcedure, router } from "../index";

function assertFacilitator(match: { facilitatorToken: string }, token?: string) {
  if (!token || token !== match.facilitatorToken) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Token de facilitador inválido" });
  }
}

async function loadMatch(slug: string) {
  const match = await getMatchBySlug(slug);
  if (!match) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Partida não encontrada" });
  }
  if (match.expiresAt < new Date()) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Partida encerrada" });
  }
  return match;
}

async function loadSeat(matchId: string, seatToken?: string) {
  if (!seatToken) return null;
  const [seat] = await db
    .select()
    .from(seats)
    .where(and(eq(seats.matchId, matchId), eq(seats.sessionToken, seatToken)));
  return seat ?? null;
}

export const gameRouter = router({
  listPalestraTasks: publicProcedure.query(async () => {
    return db
      .select({
        id: tasks.id,
        slug: tasks.slug,
        title: tasks.title,
        body: tasks.body,
        presetOrder: tasks.presetOrder,
      })
      .from(tasks)
      .where(eq(tasks.palestraPreset, true))
      .orderBy(asc(tasks.presetOrder));
  }),

  createMatch: publicProcedure
    .input(
      z.object({
        taskIds: z.tuple([z.string().uuid(), z.string().uuid(), z.string().uuid()]),
        writingDurationMinutes: z.union([z.literal(2), z.literal(3), z.literal(5)]).default(3),
      }),
    )
    .mutation(async ({ input }) => {
      const match = await createMatch(input);
      const origin = process.env.CORS_ORIGIN ?? "http://localhost:3001";
      return {
        slug: match.slug,
        facilitatorToken: match.facilitatorToken,
        playerLink: `${origin}/p/${match.slug}`,
        facilitatorLink: `${origin}/p/${match.slug}/conduzir?k=${match.facilitatorToken}`,
        telaoLink: `${origin}/p/${match.slug}/telao?k=${match.facilitatorToken}`,
      };
    }),

  listAvatarKinds: publicProcedure.query(() => AVATAR_KINDS),

  joinMatch: publicProcedure
    .input(
      z.object({
        slug: z.string().min(4),
        avatarKind: z.enum(AVATAR_KINDS).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      if (match.status !== "lobby") {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Partida já iniciada — entrada só no lobby",
        });
      }

      const count = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(seats)
        .where(eq(seats.matchId, match.id));
      if ((count[0]?.c ?? 0) >= MAX_SEATS) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Partida cheia (30 assentos)" });
      }

      const existing = await db
        .select({ displayName: seats.displayName })
        .from(seats)
        .where(eq(seats.matchId, match.id));
      const taken = new Set(existing.map((s) => s.displayName));
      const displayName = pickUniqueDisplayName(taken);

      const kind =
        input.avatarKind && isAvatarKind(input.avatarKind)
          ? input.avatarKind
          : randomAvatarKind();
      const spawn = spawnPosition(displayName);

      const [seat] = await db
        .insert(seats)
        .values({
          matchId: match.id,
          displayName,
          sessionToken: generateToken(16),
          avatarKind: kind,
          presenceX: spawn.presenceX,
          presenceY: spawn.presenceY,
          presenceAt: new Date(),
        })
        .returning();

      return {
        seatToken: seat!.sessionToken,
        seatId: seat!.id,
        avatarKind: seat!.avatarKind,
        displayName: seat!.displayName,
      };
    }),

  getState: publicProcedure
    .input(
      z.object({
        slug: z.string(),
        seatToken: z.string().optional(),
        facilitatorToken: z.string().optional(),
      }),
    )
    .query(async ({ input }) => {
      const match = await loadMatch(input.slug);
      const isFacilitator = Boolean(
        input.facilitatorToken && input.facilitatorToken === match.facilitatorToken,
      );
      const seat = await loadSeat(match.id, input.seatToken);

      await maybeAutoEndWriting(match.id);

      const snapshot = await buildMatchSnapshot(match.id, {
        seatId: seat?.id,
        isFacilitator,
      });

      return { ...snapshot, mySeatId: seat?.id ?? null };
    }),

  moveAvatar: publicProcedure
    .input(
      z.object({
        slug: z.string(),
        seatToken: z.string(),
        x: z.number().int().min(0).max(1000),
        y: z.number().int().min(0).max(1000),
      }),
    )
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      if (match.status !== "lobby" && match.status !== "writing") {
        return { ok: false };
      }
      if (match.status === "writing" && match.pausedAt) {
        return { ok: false };
      }

      const seat = await loadSeat(match.id, input.seatToken);
      if (!seat) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Assento inválido" });
      }

      await db
        .update(seats)
        .set({
          presenceX: input.x,
          presenceY: input.y,
          presenceAt: new Date(),
        })
        .where(eq(seats.id, seat.id));

      return { ok: true };
    }),

  updatePrompt: publicProcedure
    .input(
      z.object({
        slug: z.string(),
        seatToken: z.string(),
        content: z.string().max(20_000),
      }),
    )
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      if (match.status !== "writing") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Rodada não está em escrita" });
      }
      if (match.pausedAt) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Partida pausada" });
      }

      const seat = await loadSeat(match.id, input.seatToken);
      if (!seat) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Assento inválido" });
      }

      await db
        .insert(prompts)
        .values({
          matchId: match.id,
          seatId: seat.id,
          roundIndex: match.currentRoundIndex,
          content: input.content,
        })
        .onConflictDoUpdate({
          target: [prompts.seatId, prompts.roundIndex],
          set: { content: input.content, updatedAt: new Date() },
        });

      await db
        .update(seats)
        .set({
          isTyping: input.content.trim().length > 0,
          presenceAt: new Date(),
        })
        .where(eq(seats.id, seat.id));

      return { ok: true };
    }),

  facilitatorStartRound: publicProcedure
    .input(z.object({ slug: z.string(), facilitatorToken: z.string() }))
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      assertFacilitator(match, input.facilitatorToken);

      if (
        match.status !== "lobby" &&
        match.status !== "evaluating" &&
        match.status !== "revealing"
      ) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Estado inválido para iniciar rodada",
        });
      }

      let roundIndex = match.currentRoundIndex;

      if (match.status === "evaluating" || match.status === "revealing") {
        await runEvaluationsForRound(match.id, roundIndex);

        const roundPrompts = await db
          .select({ id: prompts.id })
          .from(prompts)
          .where(
            and(eq(prompts.matchId, match.id), eq(prompts.roundIndex, roundIndex)),
          );

        if (roundPrompts.length === 0) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "Nenhum prompt para avaliar nesta rodada",
          });
        }

        for (const p of roundPrompts) {
          const [ev] = await db
            .select({ id: evaluations.id })
            .from(evaluations)
            .where(eq(evaluations.promptId, p.id));
          if (!ev) {
            throw new TRPCError({
              code: "PRECONDITION_FAILED",
              message: "Aguardando conclusão das avaliações",
            });
          }
        }

        if (roundIndex >= 2) {
          await db
            .update(matches)
            .set({ status: "finished", phaseStartedAt: new Date() })
            .where(eq(matches.id, match.id));
          return { roundIndex, finished: true };
        }

        roundIndex += 1;
      }

      await finalizePromptsForRound(match.id, roundIndex);

      await db
        .update(matches)
        .set({
          status: "writing",
          currentRoundIndex: roundIndex,
          phaseStartedAt: new Date(),
          pausedAt: null,
          pauseRemainingMs: null,
          spotlightSeatId: null,
          spotlightKind: null,
        })
        .where(eq(matches.id, match.id));

      return { roundIndex };
    }),

  facilitatorPause: publicProcedure
    .input(z.object({ slug: z.string(), facilitatorToken: z.string() }))
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      assertFacilitator(match, input.facilitatorToken);
      if (match.status !== "writing") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Só pausa durante escrita" });
      }

      const remaining = getRemainingMs(match);
      await db
        .update(matches)
        .set({ pausedAt: new Date(), pauseRemainingMs: remaining ?? 0 })
        .where(eq(matches.id, match.id));
      return { ok: true };
    }),

  facilitatorResume: publicProcedure
    .input(z.object({ slug: z.string(), facilitatorToken: z.string() }))
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      assertFacilitator(match, input.facilitatorToken);
      if (!match.pausedAt) return { ok: true };

      const remaining = match.pauseRemainingMs ?? 0;
      const phaseStartedAt = new Date(Date.now() - (writingDurationMs(match) - remaining));

      await db
        .update(matches)
        .set({
          pausedAt: null,
          pauseRemainingMs: null,
          phaseStartedAt,
        })
        .where(eq(matches.id, match.id));
      return { ok: true };
    }),

  facilitatorExtend: publicProcedure
    .input(
      z.object({
        slug: z.string(),
        facilitatorToken: z.string(),
        additionalSeconds: z.number().min(15).max(300).default(30),
      }),
    )
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      assertFacilitator(match, input.facilitatorToken);
      await db
        .update(matches)
        .set({
          extraWritingMs: match.extraWritingMs + input.additionalSeconds * 1000,
        })
        .where(eq(matches.id, match.id));
      return { ok: true };
    }),

  facilitatorEndWriting: publicProcedure
    .input(z.object({ slug: z.string(), facilitatorToken: z.string() }))
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      assertFacilitator(match, input.facilitatorToken);
      if (match.status !== "writing") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Não está em escrita" });
      }

      await finalizePromptsForRound(match.id, match.currentRoundIndex);

      await db
        .update(matches)
        .set({
          status: "evaluating",
          evaluationsStartedAt: new Date(),
          phaseStartedAt: new Date(),
        })
        .where(eq(matches.id, match.id));

      void runEvaluationsForRound(match.id, match.currentRoundIndex);
      return { ok: true };
    }),

  facilitatorReveal: publicProcedure
    .input(z.object({ slug: z.string(), facilitatorToken: z.string() }))
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      assertFacilitator(match, input.facilitatorToken);

      if (match.status !== "evaluating" && match.status !== "writing") {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Revelar só após avaliação",
        });
      }

      await runEvaluationsForRound(match.id, match.currentRoundIndex);

      await db
        .update(matches)
        .set({ status: "revealing", phaseStartedAt: new Date() })
        .where(eq(matches.id, match.id));

      await ensureDefaultSpotlight(match.id);

      return { ok: true };
    }),

  facilitatorSetSpotlight: publicProcedure
    .input(
      z.object({
        slug: z.string(),
        facilitatorToken: z.string(),
        kind: z.enum(["worst", "best", "custom"]),
        seatId: z.string().uuid().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      assertFacilitator(match, input.facilitatorToken);

      let seatId = input.seatId;
      if (input.kind !== "custom" || !seatId) {
        const roundRows = await db
          .select({
            seatId: seats.id,
            total: evaluations.total,
            content: prompts.content,
          })
          .from(prompts)
          .innerJoin(seats, eq(prompts.seatId, seats.id))
          .innerJoin(evaluations, eq(evaluations.promptId, prompts.id))
          .where(
            and(eq(prompts.matchId, match.id), eq(prompts.roundIndex, match.currentRoundIndex)),
          );

        seatId =
          pickDefaultSpotlightSeatId(
            roundRows.map((r) => ({
              seatId: r.seatId,
              total: r.total,
              content: r.content,
            })),
            input.kind === "best" ? "best" : "worst",
          ) ?? undefined;
      }

      if (!seatId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Nenhum prompt para destaque" });
      }

      await db
        .update(matches)
        .set({
          spotlightSeatId: seatId,
          spotlightKind: input.kind,
        })
        .where(eq(matches.id, match.id));

      return { seatId };
    }),

  facilitatorFinish: publicProcedure
    .input(z.object({ slug: z.string(), facilitatorToken: z.string() }))
    .mutation(async ({ input }) => {
      const match = await loadMatch(input.slug);
      assertFacilitator(match, input.facilitatorToken);
      await db.update(matches).set({ status: "finished" }).where(eq(matches.id, match.id));
      return { ok: true };
    }),
});