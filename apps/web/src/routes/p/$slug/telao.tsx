import { createFileRoute } from "@tanstack/react-router";
import { Badge } from "@prompt-dojo/ui/components/badge";
import { Card, CardContent } from "@prompt-dojo/ui/components/card";
import { z } from "zod";

import { RankingList } from "@/components/game/ranking-list";
import { TimerDisplay } from "@/components/game/timer-display";
import { useMatchState } from "@/hooks/use-match-poll";

const searchSchema = z.object({
  k: z.string().optional(),
});

export const Route = createFileRoute("/p/$slug/telao")({
  validateSearch: searchSchema,
  component: TelaoPage,
});

function TelaoPage() {
  const { slug } = Route.useParams();
  const { k } = Route.useSearch();
  const state = useMatchState(slug, {
    facilitatorToken: k ?? null,
    enabled: Boolean(k),
  });

  const data = state.data;
  const isFinished = data?.match.status === "finished";

  return (
    <div className="bg-background min-h-svh px-8 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-muted-foreground text-sm tracking-widest uppercase">Prompt Dojo</p>
          <h1 className="mt-1 text-4xl font-bold tracking-tight">
            {isFinished ? "Ranking final" : (data?.task?.title ?? "Aguardando rodada")}
          </h1>
          {data ? (
            <p className="text-muted-foreground mt-2 text-lg">
              Rodada {data.match.currentRoundIndex + 1}/3 · {statusLabel(data.match.status)}
            </p>
          ) : null}
        </div>
        <TimerDisplay remainingMs={data?.match.remainingMs ?? null} />
      </div>

      {data?.task && data.match.status === "writing" ? (
        <Card className="mb-8 border-dashed">
          <CardContent className="py-6">
            <p className="text-lg whitespace-pre-wrap">{data.task.body}</p>
          </CardContent>
        </Card>
      ) : null}

      {isFinished ? (
        <>
          {data.badges && data.badges.length > 0 ? (
            <div className="mb-8 flex flex-wrap gap-3">
              {data.badges.map((b) => (
                <Badge
                  key={b.kind}
                  variant={b.kind === "prompt_perigoso" ? "destructive" : "secondary"}
                  className="px-4 py-2 text-base"
                >
                  {b.label}
                  {b.anonymous ? "" : b.displayName ? ` — ${b.displayName}` : ""}
                  {b.reason ? ` (${b.reason})` : ""}
                </Badge>
              ))}
            </div>
          ) : null}

          <RankingList title="Ranking da partida" entries={data.partidaRanking ?? []} />
        </>
      ) : (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            {data?.match.status === "evaluating" ? (
              <p className="text-muted-foreground animate-pulse text-xl">
                Avaliando prompts…
              </p>
            ) : data?.match.status === "writing" ? (
              <p className="text-muted-foreground text-xl">Rodada em andamento</p>
            ) : (
              <p className="text-muted-foreground text-xl">
                Pontuações reveladas ao final das 3 rodadas
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    lobby: "Lobby",
    writing: "Escrevendo",
    evaluating: "Avaliando",
    revealing: "Revelação",
    finished: "Encerrada",
  };
  return map[status] ?? status;
}
