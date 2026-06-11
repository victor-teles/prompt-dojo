import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Badge } from "@prompt-dojo/ui/components/badge";
import { Button } from "@prompt-dojo/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@prompt-dojo/ui/components/card";
import { z } from "zod";
import { toast } from "sonner";

import { TimerDisplay } from "@/components/game/timer-display";
import { useMatchState } from "@/hooks/use-match-poll";
import { useTRPC } from "@/utils/trpc";

const searchSchema = z.object({
  k: z.string().optional(),
});

export const Route = createFileRoute("/p/$slug/conduzir")({
  validateSearch: searchSchema,
  component: FacilitatorPage,
});

function FacilitatorPage() {
  const { slug } = Route.useParams();
  const { k } = Route.useSearch();
  const trpc = useTRPC();
  const state = useMatchState(slug, {
    facilitatorToken: k ?? null,
    enabled: Boolean(k),
  });

  const startRound = useMutation(trpc.game.facilitatorStartRound.mutationOptions());
  const pause = useMutation(trpc.game.facilitatorPause.mutationOptions());
  const resume = useMutation(trpc.game.facilitatorResume.mutationOptions());
  const extend = useMutation(trpc.game.facilitatorExtend.mutationOptions());
  const endWriting = useMutation(trpc.game.facilitatorEndWriting.mutationOptions());

  if (!k) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <p className="text-destructive">Token do facilitador ausente na URL.</p>
      </div>
    );
  }

  const data = state.data;
  const token = k;

  const act = async (fn: () => Promise<unknown>, label: string) => {
    try {
      await fn();
      toast.success(label);
      await state.refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    }
  };

  const telaoUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/p/${slug}/telao?k=${encodeURIComponent(token)}`
      : "";

  const isLastRound = (data?.match.currentRoundIndex ?? 0) >= 2;

  return (
    <div className="container mx-auto max-w-5xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Condução</h1>
          <p className="text-muted-foreground text-sm">
            Partida {slug} · {data?.seatCount ?? 0} jogadores
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <TimerDisplay remainingMs={data?.match.remainingMs ?? null} />
          {telaoUrl ? (
            <Button variant="outline" size="sm" asChild>
              <a href={telaoUrl} target="_blank" rel="noreferrer">
                Abrir telão ↗
              </a>
            </Button>
          ) : null}
        </div>
      </header>

      {!data ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : (
        <>
          <Card className="mb-4">
            <CardHeader>
              <CardTitle className="text-base">Controles</CardTitle>
              <CardDescription>
                Estado: <Badge variant="outline">{statusLabel(data.match.status)}</Badge> · Rodada{" "}
                {data.match.currentRoundIndex + 1}/3
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {data.match.status === "lobby" && (
                <Button
                  onClick={() =>
                    act(
                      () => startRound.mutateAsync({ slug, facilitatorToken: token }),
                      "Rodada iniciada",
                    )
                  }
                >
                  Iniciar rodada 1
                </Button>
              )}
              {data.match.status === "writing" && (
                <>
                  <Button
                    variant="outline"
                    onClick={() =>
                      act(
                        () => pause.mutateAsync({ slug, facilitatorToken: token }),
                        "Pausado",
                      )
                    }
                  >
                    Pausar
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      act(
                        () => resume.mutateAsync({ slug, facilitatorToken: token }),
                        "Retomado",
                      )
                    }
                  >
                    Retomar
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      act(
                        () =>
                          extend.mutateAsync({
                            slug,
                            facilitatorToken: token,
                            additionalSeconds: 30,
                          }),
                        "+30s",
                      )
                    }
                  >
                    +30s
                  </Button>
                  <Button
                    onClick={() =>
                      act(
                        () => endWriting.mutateAsync({ slug, facilitatorToken: token }),
                        "Avaliações iniciadas",
                      )
                    }
                  >
                    Encerrar escrita
                  </Button>
                </>
              )}
              {data.match.status === "evaluating" && (
                <Button
                  disabled={!data.evalsComplete}
                  onClick={() =>
                    act(
                      () => startRound.mutateAsync({ slug, facilitatorToken: token }),
                      isLastRound ? "Partida encerrada" : "Próxima rodada",
                    )
                  }
                >
                  {isLastRound ? "Encerrar partida e mostrar ranking" : "Próxima rodada"}
                  {!data.evalsComplete ? " (aguardando IA)" : ""}
                </Button>
              )}
            </CardContent>
          </Card>

          {data.match.status === "evaluating" ? (
            <p className="text-muted-foreground mb-4 text-sm">
              Avaliando prompts da rodada… As pontuações só serão reveladas ao final da partida.
            </p>
          ) : null}

          {data.task ? (
            <Card className="mb-4">
              <CardHeader>
                <CardTitle className="text-lg">{data.task.title}</CardTitle>
                <CardDescription className="whitespace-pre-wrap">{data.task.body}</CardDescription>
              </CardHeader>
            </Card>
          ) : null}

          {data.match.status !== "writing" && data.match.status !== "lobby" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Prompts da rodada</CardTitle>
                <CardDescription>
                  {data.match.status === "finished"
                    ? "Partida encerrada — ranking disponível no telão."
                    : "Conteúdo visível; pontuações ocultas até o fim."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.prompts.map((p) => (
                  <div key={p.seatId} className="rounded-md border p-3">
                    <div className="mb-2 flex justify-between">
                      <span className="font-medium">{p.displayName}</span>
                    </div>
                    <pre className="text-muted-foreground max-h-32 overflow-y-auto text-xs whitespace-pre-wrap">
                      {p.content || "(vazio)"}
                    </pre>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </>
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
