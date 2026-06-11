import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Badge } from "@prompt-dojo/ui/components/badge";
import { Button } from "@prompt-dojo/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@prompt-dojo/ui/components/card";
import { Label } from "@prompt-dojo/ui/components/label";
import { Textarea } from "@prompt-dojo/ui/components/textarea";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AvatarPicker } from "@/components/game/avatar-picker";
import { CriteriaScores } from "@/components/game/criteria-scores";
import { CursorArenaPanel } from "@/components/game/cursor-arena-panel";
import { RankingList } from "@/components/game/ranking-list";
import { TimerDisplay } from "@/components/game/timer-display";
import { useCursorArena } from "@/hooks/use-cursor-arena";
import { useMatchState } from "@/hooks/use-match-poll";
import type { AvatarKind } from "@/lib/avatars";
import { getSeatToken, setSeatToken } from "@/lib/session";
import { useTRPC } from "@/utils/trpc";

export const Route = createFileRoute("/p/$slug/")({
  component: PlayerPage,
});

const MIN_PROMPT_CHARS = 24;

function promptReadyKey(slug: string, roundIndex: number) {
  return `prompt-dojo:prompt-ready:${slug}:${roundIndex}`;
}

function arenaStartKey(slug: string, roundIndex: number) {
  return `prompt-dojo:arena-start:${slug}:${roundIndex}`;
}

function PlayerPage() {
  const { slug } = Route.useParams();
  const trpc = useTRPC();
  const [seatToken, setSeatTokenState] = useState<string | null>(() => getSeatToken(slug));
  const [avatarKind, setAvatarKind] = useState<AvatarKind>("mini-dev");
  const [draft, setDraft] = useState("");
  const [promptReady, setPromptReady] = useState(false);
  const [arenaStartMs, setArenaStartMs] = useState<number | null>(null);

  const state = useMatchState(slug, { seatToken, enabled: Boolean(seatToken) });

  const roundIndex = state.data?.match.currentRoundIndex ?? 0;
  const isWriting = state.data?.match.status === "writing";
  const mySeatId = state.data?.mySeatId ?? null;
  const myDisplayName =
    state.data?.prompts.find((p) => p.isOwn)?.displayName ??
    state.data?.seats.find((s) => s.id === mySeatId)?.displayName ??
    null;

  useEffect(() => {
    if (!isWriting) {
      setPromptReady(false);
      setArenaStartMs(null);
      return;
    }
    const ready = sessionStorage.getItem(promptReadyKey(slug, roundIndex)) === "1";
    setPromptReady(ready);
    if (ready) {
      const stored = sessionStorage.getItem(arenaStartKey(slug, roundIndex));
      setArenaStartMs(stored ? Number(stored) : Date.now());
    }
  }, [isWriting, slug, roundIndex]);

  const join = useMutation(
    trpc.game.joinMatch.mutationOptions({
      onSuccess: (data) => {
        setSeatToken(slug, data.seatToken);
        setSeatTokenState(data.seatToken);
        toast.success(`Você entrou como ${data.displayName}`);
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  const submitPrompt = useMutation(trpc.game.updatePrompt.mutationOptions());

  useEffect(() => {
    const mine = state.data?.prompts.find((p) => p.isOwn);
    if (mine && isWriting && draft === "") {
      setDraft(mine.content);
    }
  }, [state.data?.prompts, isWriting, draft]);

  const inArena = isWriting && promptReady && arenaStartMs != null;

  const arena = useCursorArena({
    slug,
    roundIndex,
    arenaStartMs,
    seatId: mySeatId,
    displayName: myDisplayName,
    avatarKind,
    active: Boolean(seatToken) && isWriting && promptReady,
    inArena,
    promptReady,
  });

  const handleSubmitPrompt = async () => {
    if (!seatToken || draft.trim().length < MIN_PROMPT_CHARS || submitPrompt.isPending) return;
    try {
      await submitPrompt.mutateAsync({ slug, seatToken, content: draft });
      const start = Date.now();
      setPromptReady(true);
      setArenaStartMs(start);
      sessionStorage.setItem(promptReadyKey(slug, roundIndex), "1");
      sessionStorage.setItem(arenaStartKey(slug, roundIndex), String(start));
      toast.success("Prompt enviado. Boa sorte na arena!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao enviar prompt");
    }
  };

  if (!seatToken) {
    return (
      <div className="container mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold">Entrar na partida</h1>
          <p className="text-muted-foreground text-sm">Código: {slug}</p>
          <p className="text-muted-foreground text-sm">
            Escolha seu personagem. Você ganha um apelido aleatório no dojo.
          </p>
        </div>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-2">
              <Label>Seu personagem no dojo</Label>
              <AvatarPicker value={avatarKind} onChange={setAvatarKind} />
            </div>
            <Button
              className="w-full"
              disabled={join.isPending}
              onClick={() => join.mutate({ slug, avatarKind })}
            >
              {join.isPending ? "Entrando…" : "Entrar no dojo"}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const data = state.data;
  if (!data) {
    return (
      <div className="text-muted-foreground flex min-h-[50vh] items-center justify-center">
        Carregando partida…
      </div>
    );
  }

  const canSubmit = draft.trim().length >= MIN_PROMPT_CHARS && !promptReady;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Prompt Dojo</h1>
          <p className="text-muted-foreground text-sm">
            Rodada {data.match.currentRoundIndex + 1}/3 ·{" "}
            <StatusBadge status={data.match.status} />
          </p>
        </div>
        <TimerDisplay remainingMs={data.match.remainingMs} />
      </header>

      {data.match.status === "lobby" ? (
        <Card className="mb-4">
          <CardContent className="space-y-4 py-6">
            <p className="text-center text-muted-foreground">
              Aguardando o facilitador iniciar a rodada…
            </p>
            <p className="text-center text-sm">{data.seatCount} jogadores no lobby</p>
          </CardContent>
        </Card>
      ) : null}

      {data.task && data.match.status !== "lobby" ? (
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="text-lg">{data.task.title}</CardTitle>
            <CardDescription className="whitespace-pre-wrap">{data.task.body}</CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      {data.match.status === "writing" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Seu prompt</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={14}
                placeholder="Escreva o prompt que você daria para uma IA de coding…"
                className="font-mono text-sm"
                disabled={promptReady}
              />
              {!promptReady ? (
                <>
                  <Button
                    className="w-full"
                    disabled={!canSubmit || submitPrompt.isPending}
                    onClick={() => void handleSubmitPrompt()}
                  >
                    {submitPrompt.isPending ? "Enviando…" : "Enviar prompt"}
                  </Button>
                  {!canSubmit ? (
                    <p className="text-muted-foreground text-center text-xs">
                      Mínimo {MIN_PROMPT_CHARS} caracteres ({draft.trim().length}/{MIN_PROMPT_CHARS})
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-muted-foreground text-xs">
                  Prompt enviado. Você pode jogar na arena ao lado enquanto aguarda.
                </p>
              )}
            </CardContent>
          </Card>
          <CursorArenaPanel
            promptReady={promptReady}
            players={arena.players}
            meteors={arena.meteors}
            bursts={arena.bursts}
            localPos={arena.localPos}
            lives={arena.lives}
            score={arena.score}
            hitUntil={arena.hitUntil}
            connected={arena.connected}
            onPointerMove={arena.handlePointerMove}
            onShotHit={arena.destroyMeteorByShot}
            arenaStartMs={arenaStartMs}
          />
        </div>
      ) : null}

      {data.match.status === "evaluating" || data.match.status === "revealing" ? (
        <Card className="mt-4">
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              {data.match.status === "evaluating"
                ? "Avaliando prompts da rodada…"
                : "Aguardando próxima rodada…"}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              As pontuações serão reveladas ao final das 3 rodadas.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {data.match.status === "finished" ? (
        <div className="mt-6 space-y-6">
          <RankingList
            title="Ranking da partida"
            entries={data.partidaRanking ?? []}
            highlightSeatId={data.mySeatId}
          />

          {data.myRoundResults && data.myRoundResults.length > 0 ? (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Suas avaliações</h2>
              {data.myRoundResults.map((round) => (
                <Card key={round.roundIndex}>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Rodada {round.roundIndex + 1}: {round.taskTitle}
                    </CardTitle>
                    <CardDescription>
                      {round.evaluation.total}
                      <span className="text-muted-foreground"> / 100 nesta rodada</span>
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <pre className="bg-muted max-h-40 overflow-y-auto rounded-md p-3 text-xs whitespace-pre-wrap">
                      {round.content || "(prompt vazio)"}
                    </pre>
                    <CriteriaScores
                      scores={round.evaluation.scores as never}
                      feedback={round.evaluation.feedback as never}
                    />
                    <div>
                      <p className="mb-2 text-sm font-medium">Prompt refinado</p>
                      <pre className="bg-muted overflow-x-auto rounded-md p-3 text-xs whitespace-pre-wrap">
                        {round.evaluation.refinedPrompt}
                      </pre>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    lobby: "Lobby",
    writing: "Escrevendo",
    evaluating: "Avaliando",
    revealing: "Revelação",
    finished: "Encerrada",
  };
  return <Badge variant="outline">{labels[status] ?? status}</Badge>;
}
