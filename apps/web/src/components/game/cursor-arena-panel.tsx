import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@prompt-dojo/ui/components/card";
import { Gamepad2 } from "lucide-react";

import { LiveCursorArena } from "@/components/game/live-cursor-arena";
import type { CursorPlayer, MeteorBurst } from "@/hooks/use-cursor-arena";
import type { ArenaMeteor } from "@/lib/cursor-arena-meteors";

export function CursorArenaPanel({
  promptReady,
  players,
  meteors,
  bursts,
  localPos,
  lives,
  score,
  hitUntil,
  connected,
  onPointerMove,
  onShotHit,
  arenaStartMs,
}: {
  promptReady: boolean;
  players: CursorPlayer[];
  meteors: ArenaMeteor[];
  bursts: MeteorBurst[];
  localPos: { x: number; y: number };
  lives: number;
  score: number;
  hitUntil: number;
  connected: boolean;
  onPointerMove: (x: number, y: number) => void;
  onShotHit: (meteorId: string, x: number, y: number) => void;
  arenaStartMs: number | null;
}) {
  if (!promptReady) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Gamepad2 className="size-4" aria-hidden />
            Live Cursor Arena
          </CardTitle>
          <CardDescription>Envie seu prompt para jogar</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-muted/40 flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-14 text-center">
            <Gamepad2 className="text-muted-foreground mb-3 size-8" aria-hidden />
            <p className="text-sm font-medium">Mini-game aguardando</p>
            <p className="text-muted-foreground mt-1 max-w-[260px] text-xs leading-relaxed">
              Depois de enviar seu prompt, você entra na arena e desvia dos meteoros que caem do céu.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Gamepad2 className="size-4" aria-hidden />
          Live Cursor Arena
        </CardTitle>
        <CardDescription>Mova sua nave, atire nos meteoros e sobreviva.</CardDescription>
      </CardHeader>
      <CardContent>
        <LiveCursorArena
          players={players}
          meteors={meteors}
          bursts={bursts}
          localPos={localPos}
          lives={lives}
          score={score}
          hitUntil={hitUntil}
          connected={connected}
          onPointerMove={onPointerMove}
          onShotHit={onShotHit}
          arenaStartMs={arenaStartMs}
        />
      </CardContent>
    </Card>
  );
}
