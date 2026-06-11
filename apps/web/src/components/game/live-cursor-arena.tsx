import { useCallback, useEffect, useRef, useState } from "react";
import { Heart, Trophy } from "lucide-react";

import { AvatarGlyph } from "@/components/game/avatar-glyph";
import type { CursorPlayer, MeteorBurst } from "@/hooks/use-cursor-arena";
import { meteorFallProgress, meteorPosition, type ArenaMeteor } from "@/lib/cursor-arena-meteors";
import {
  createProjectile,
  findMeteorHitByProjectile,
  isProjectileActive,
  projectilePosition,
  type ArenaProjectile,
} from "@/lib/cursor-arena-projectiles";
import {
  BURST_DURATION_MS,
  destroyFlameBackgroundStyle,
  destroyFlameFrameIndex,
  METEOR_ROCK_SPRITE,
} from "@/lib/cursor-arena-sprites";

const FIRE_COOLDOWN_MS = 140;

export function LiveCursorArena({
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
  const arenaRef = useRef<HTMLDivElement>(null);
  const projectilesRef = useRef<ArenaProjectile[]>([]);
  const lastFireMsRef = useRef(0);
  const localPosRef = useRef(localPos);
  const onShotHitRef = useRef(onShotHit);
  const meteorsRef = useRef(meteors);
  const [arenaSize, setArenaSize] = useState({ w: 1, h: 1 });
  const [, setFrame] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  localPosRef.current = localPos;
  onShotHitRef.current = onShotHit;
  meteorsRef.current = meteors;

  const stunned = now < hitUntil;
  const eliminated = lives <= 0;
  const canShoot = !eliminated && !stunned;

  useEffect(() => {
    projectilesRef.current = [];
    lastFireMsRef.current = 0;
  }, [arenaStartMs]);

  useEffect(() => {
    const el = arenaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setArenaSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const t = Date.now();
      setNow(t);

      const remaining: ArenaProjectile[] = [];
      for (const projectile of projectilesRef.current) {
        if (!isProjectileActive(projectile, t)) continue;

        const hit = findMeteorHitByProjectile(projectile, meteorsRef.current, t);
        if (hit) {
          const pos = meteorPosition(hit, t);
          onShotHitRef.current(hit.id, pos.x, pos.y);
          continue;
        }

        remaining.push(projectile);
      }
      projectilesRef.current = remaining;
      setFrame((f) => f + 1);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toArenaCoords = useCallback((clientX: number, clientY: number) => {
    const el = arenaRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = Math.round(((clientX - rect.left) / rect.width) * 1000);
    const y = Math.round(((clientY - rect.top) / rect.height) * 1000);
    return {
      x: Math.min(980, Math.max(20, x)),
      y: Math.min(880, Math.max(20, y)),
    };
  }, []);

  const handleMove = useCallback(
    (clientX: number, clientY: number) => {
      if (eliminated) return;
      const coords = toArenaCoords(clientX, clientY);
      if (!coords) return;
      onPointerMove(coords.x, coords.y);
    },
    [onPointerMove, eliminated, toArenaCoords],
  );

  const shoot = useCallback(
    (targetX: number, targetY: number) => {
      if (!canShoot) return;
      const t = Date.now();
      if (t - lastFireMsRef.current < FIRE_COOLDOWN_MS) return;
      lastFireMsRef.current = t;

      const ship = localPosRef.current;
      const projectile = createProjectile(ship.x, ship.y, targetX, targetY, t);
      projectilesRef.current = [...projectilesRef.current, projectile];
      setFrame((f) => f + 1);
    },
    [canShoot],
  );

  const onArenaClick = useCallback(
    (e: React.MouseEvent) => {
      if (eliminated) return;
      const coords = toArenaCoords(e.clientX, e.clientY);
      if (!coords) return;
      shoot(coords.x, coords.y);
    },
    [eliminated, toArenaCoords, shoot],
  );

  const projectiles = projectilesRef.current;

  return (
    <div className="cursor-arena-shell">
      <div className="cursor-arena-hud">
        <div className="flex items-center gap-3">
          <span className="bg-muted/80 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
            <span
              className={`size-2 rounded-full ${connected ? "bg-emerald-500" : "bg-amber-500"}`}
              aria-hidden
            />
            {connected ? "Ao vivo" : "Conectando…"}
          </span>
          <span className="text-muted-foreground flex items-center gap-1 text-xs">
            <Trophy className="size-3.5" aria-hidden />
            {score} pts
          </span>
          <span className="flex items-center gap-0.5 text-xs">
            {Array.from({ length: 3 }).map((_, i) => (
              <Heart
                key={i}
                className={`size-3.5 ${i < lives ? "fill-red-500 text-red-500" : "text-muted-foreground/40"}`}
                aria-hidden
              />
            ))}
            <span className="sr-only">{lives} vidas</span>
          </span>
        </div>
        <p className="text-muted-foreground text-xs">Mova a nave · clique para atirar nos meteoros</p>
      </div>

      <div
        ref={arenaRef}
        className={`cursor-arena ${stunned ? "cursor-arena--hit" : ""} ${eliminated ? "cursor-arena--out" : ""}`}
        onClick={onArenaClick}
        onPointerMove={(e) => handleMove(e.clientX, e.clientY)}
        onPointerEnter={(e) => handleMove(e.clientX, e.clientY)}
        role="application"
        aria-label="Live Cursor Arena. Mova a nave e clique para atirar nos meteoros."
      >
        <div className="cursor-arena-floor" aria-hidden />

        {projectiles.map((projectile) => (
          <ProjectileSprite key={projectile.id} projectile={projectile} now={now} />
        ))}

        {meteors.map((meteor) => {
          const pos = meteorPosition(meteor, now);
          const progress = meteorFallProgress(meteor, now);
          const size = Math.max(44, (meteor.radius * 2.4 * arenaSize.w) / 1000);
          return (
            <img
              key={meteor.id}
              src={METEOR_ROCK_SPRITE}
              alt=""
              className="cursor-arena-meteor-sprite"
              draggable={false}
              style={{
                left: `${pos.x / 10}%`,
                top: `${pos.y / 10}%`,
                width: size,
                height: size,
                rotate: `${meteor.spin + progress * 120}deg`,
              }}
              aria-hidden
            />
          );
        })}

        {bursts.map((burst) => (
          <BurstSprite key={burst.id} burst={burst} now={now} arenaWidth={arenaSize.w} />
        ))}

        {players
          .filter((p) => !p.isSelf)
          .map((player) => (
            <RemoteCursor key={player.seatId} player={player} stunned={now < player.hitUntil} />
          ))}

        {!eliminated ? (
          <SelfCursor
            x={localPos.x}
            y={localPos.y}
            stunned={stunned}
            displayName="Você"
            accent={players.find((p) => p.isSelf)?.accent ?? "hsl(220 65% 48%)"}
          />
        ) : (
          <div className="cursor-arena-eliminated">
            <p className="text-sm font-semibold">Você foi eliminado</p>
            <p className="text-muted-foreground mt-1 text-xs">Pontuação final: {score}</p>
          </div>
        )}
      </div>

      <div className="cursor-arena-roster">
        {players.map((p) => (
          <span
            key={p.seatId}
            className={`cursor-roster-chip ${p.isSelf ? "cursor-roster-chip--self" : ""}`}
            style={{ "--chip-accent": p.accent } as React.CSSProperties}
          >
            <AvatarGlyph kind={p.avatarKind} size={16} />
            <span className="max-w-[64px] truncate">{p.isSelf ? "Você" : p.displayName}</span>
            <span className="text-muted-foreground font-mono text-[9px]">{p.score}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function ProjectileSprite({ projectile, now }: { projectile: ArenaProjectile; now: number }) {
  const pos = projectilePosition(projectile, now);
  const angle = (Math.atan2(projectile.dirY, projectile.dirX) * 180) / Math.PI;

  return (
    <div
      className="cursor-arena-projectile"
      style={{
        left: `${pos.x / 10}%`,
        top: `${pos.y / 10}%`,
        rotate: `${angle}deg`,
      }}
      aria-hidden
    />
  );
}

function BurstSprite({
  burst,
  now,
  arenaWidth,
}: {
  burst: MeteorBurst;
  now: number;
  arenaWidth: number;
}) {
  const elapsed = now - burst.startedAt;
  if (elapsed < 0 || elapsed > BURST_DURATION_MS + 50) return null;

  const frameIdx = destroyFlameFrameIndex(elapsed);
  const size = Math.max(52, arenaWidth * 0.14);

  return (
    <div
      className="cursor-arena-flame-sprite"
      style={{
        left: `${burst.x / 10}%`,
        top: `${burst.y / 10}%`,
        ...destroyFlameBackgroundStyle(frameIdx, size),
      }}
      aria-hidden
    />
  );
}

function cursorStyle(x: number, y: number, accent: string) {
  return {
    left: `${x / 10}%`,
    top: `${y / 10}%`,
    transform: "translate(-50%, -50%)",
    "--cursor-accent": accent,
  } as React.CSSProperties;
}

function SelfCursor({
  x,
  y,
  stunned,
  displayName,
  accent,
}: {
  x: number;
  y: number;
  stunned: boolean;
  displayName: string;
  accent: string;
}) {
  return (
    <div
      className={`cursor-player cursor-player--self ${stunned ? "cursor-player--hit" : ""}`}
      style={cursorStyle(x, y, accent)}
    >
      <span className="cursor-player-pointer" aria-hidden />
      <span className="cursor-player-label">{displayName}</span>
    </div>
  );
}

function RemoteCursor({ player, stunned }: { player: CursorPlayer; stunned: boolean }) {
  return (
    <div
      className={`cursor-player ${stunned ? "cursor-player--hit" : ""}`}
      style={cursorStyle(player.x, player.y, player.accent)}
    >
      <span className="cursor-player-pointer" aria-hidden />
      <span className="cursor-player-label">{player.displayName}</span>
    </div>
  );
}
