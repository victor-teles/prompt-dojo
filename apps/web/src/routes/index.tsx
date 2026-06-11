import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge } from "@prompt-dojo/ui/components/badge";
import { Button } from "@prompt-dojo/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@prompt-dojo/ui/components/card";
import { Label } from "@prompt-dojo/ui/components/label";
import { useState } from "react";
import { toast } from "sonner";

import { useTRPC } from "@/utils/trpc";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const trpc = useTRPC();
  const tasks = useQuery(trpc.game.listPalestraTasks.queryOptions());
  const [selected, setSelected] = useState<string[]>([]);
  const [duration, setDuration] = useState<2 | 3 | 5>(3);
  const [created, setCreated] = useState<{
    playerLink: string;
    facilitatorLink: string;
    telaoLink: string;
  } | null>(null);

  const createMatch = useMutation(
    trpc.game.createMatch.mutationOptions({
      onSuccess: (data) => {
        setCreated({
          playerLink: data.playerLink,
          facilitatorLink: data.facilitatorLink,
          telaoLink: data.telaoLink,
        });
        toast.success("Partida criada");
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  const toggleTask = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        toast.message("Selecione exatamente 3 tarefas");
        return prev;
      }
      return [...prev, id];
    });
  };

  const moveTask = (id: string, dir: -1 | 1) => {
    setSelected((prev) => {
      const i = prev.indexOf(id);
      if (i < 0) return prev;
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  };

  const orderedTasks = tasks.data ?? [];

  return (
    <div className="container mx-auto max-w-3xl px-4 py-8">
      <div className="mb-8 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Prompt Dojo</h1>
        <p className="text-muted-foreground">
          Treine prompts para IA de coding — partida multiplayer ao vivo com avaliação por
          critérios.
        </p>
      </div>

      {created ? (
        <Card>
          <CardHeader>
            <CardTitle>Partida pronta</CardTitle>
            <CardDescription>Compartilhe os links abaixo. Entrada só pelo link do jogador.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <LinkRow label="Jogadores (QR)" href={created.playerLink} />
            <LinkRow label="Condução" href={created.facilitatorLink} />
            <LinkRow label="Telão" href={created.telaoLink} />
            <Button variant="outline" onClick={() => setCreated(null)}>
              Criar outra partida
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Nova partida</CardTitle>
            <CardDescription>
              Pacote palestra — escolha 3 tarefas e reordene pela ordem desejada das rodadas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Tempo de escrita por rodada</Label>
              <div className="flex gap-2">
                {([2, 3, 5] as const).map((m) => (
                  <Button
                    key={m}
                    type="button"
                    variant={duration === m ? "default" : "outline"}
                    size="sm"
                    onClick={() => setDuration(m)}
                  >
                    {m} min
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Tarefas ({selected.length}/3)</Label>
                {selected.length === 3 ? (
                  <Badge variant="secondary">Pronto</Badge>
                ) : null}
              </div>
              {tasks.isLoading ? (
                <p className="text-muted-foreground text-sm">Carregando catálogo…</p>
              ) : (
                <ul className="space-y-2">
                  {orderedTasks.map((t) => {
                    const order = selected.indexOf(t.id);
                    const isOn = order >= 0;
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          className={`w-full rounded-lg border p-3 text-left transition-colors ${
                            isOn ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-medium">{t.title}</p>
                              <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">
                                {t.body}
                              </p>
                            </div>
                            {isOn ? (
                              <div className="flex shrink-0 flex-col items-end gap-1">
                                <Badge>Rodada {order + 1}</Badge>
                                <div className="flex gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2"
                                    disabled={order === 0}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveTask(t.id, -1);
                                    }}
                                  >
                                    ↑
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2"
                                    disabled={order === selected.length - 1}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveTask(t.id, 1);
                                    }}
                                  >
                                    ↓
                                  </Button>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                disabled={selected.length !== 3 || createMatch.isPending}
                onClick={() =>
                  createMatch.mutate({
                    taskIds: selected as [string, string, string],
                    writingDurationMinutes: duration,
                  })
                }
              >
                Criar partida
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function LinkRow({ label, href }: { label: string; href: string }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{label}</p>
      <a
        href={href}
        className="text-primary block break-all text-sm underline-offset-4 hover:underline"
      >
        {href}
      </a>
    </div>
  );
}