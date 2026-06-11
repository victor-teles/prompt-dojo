import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const matchStatusEnum = pgEnum("match_status", [
  "lobby",
  "writing",
  "evaluating",
  "revealing",
  "finished",
]);

export const spotlightKindEnum = pgEnum("spotlight_kind", [
  "worst",
  "best",
  "custom",
]);

export const avatarKindEnum = pgEnum("avatar_kind", [
  "robo",
  "gato",
  "foguete",
  "fantasma",
  "mini-dev",
]);

export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  palestraPreset: boolean("palestra_preset").notNull().default(false),
  presetOrder: integer("preset_order"),
  demoMode: boolean("demo_mode").notNull().default(false),
  demoEvaluation: jsonb("demo_evaluation"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const matches = pgTable("matches", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  facilitatorToken: text("facilitator_token").notNull(),
  status: matchStatusEnum("status").notNull().default("lobby"),
  currentRoundIndex: integer("current_round_index").notNull().default(0),
  writingDurationMinutes: integer("writing_duration_minutes").notNull().default(3),
  phaseStartedAt: timestamp("phase_started_at", { withTimezone: true }),
  pausedAt: timestamp("paused_at", { withTimezone: true }),
  pauseRemainingMs: integer("pause_remaining_ms"),
  extraWritingMs: integer("extra_writing_ms").notNull().default(0),
  cursorArenaEnabled: boolean("cursor_arena_enabled").notNull().default(false),
  spotlightSeatId: uuid("spotlight_seat_id"),
  spotlightKind: spotlightKindEnum("spotlight_kind"),
  evaluationsStartedAt: timestamp("evaluations_started_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const matchTasks = pgTable(
  "match_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id),
    roundIndex: integer("round_index").notNull(),
  },
  (t) => [uniqueIndex("match_round_idx").on(t.matchId, t.roundIndex)],
);

export const seats = pgTable(
  "seats",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    sessionToken: text("session_token").notNull(),
    avatarKind: avatarKindEnum("avatar_kind").notNull().default("mini-dev"),
    presenceX: integer("presence_x"),
    presenceY: integer("presence_y"),
    isTyping: boolean("is_typing").notNull().default(false),
    presenceAt: timestamp("presence_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("seat_name_per_match").on(t.matchId, t.displayName)],
);

export const prompts = pgTable(
  "prompts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seatId: uuid("seat_id")
      .notNull()
      .references(() => seats.id, { onDelete: "cascade" }),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    roundIndex: integer("round_index").notNull(),
    content: text("content").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("prompt_per_seat_round").on(t.seatId, t.roundIndex)],
);

export const evaluations = pgTable("evaluations", {
  id: uuid("id").defaultRandom().primaryKey(),
  promptId: uuid("prompt_id")
    .notNull()
    .references(() => prompts.id, { onDelete: "cascade" })
    .unique(),
  scores: jsonb("scores").notNull(),
  total: integer("total").notNull(),
  feedback: jsonb("feedback").notNull(),
  refinedPrompt: text("refined_prompt").notNull(),
  isDemoMode: boolean("is_demo_mode").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type CriterionScores = {
  contexto: number;
  objetivo: number;
  restricoes: number;
  exemplos: number;
  criteriosAceitacao: number;
  clareza: number;
};

export type CriterionFeedback = Record<keyof CriterionScores, string>;