import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { getArenaMeteors, isInsideMeteor, type ArenaMeteor } from "@/lib/cursor-arena-meteors";
import { BURST_DURATION_MS } from "@/lib/cursor-arena-sprites";
import type { AvatarKind } from "@/lib/avatars";
import { AVATAR_META } from "@/lib/avatars";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

export type CursorPlayer = {
  seatId: string;
  displayName: string;
  avatarKind: AvatarKind;
  accent: string;
  x: number;
  y: number;
  promptReady: boolean;
  inArena: boolean;
  lives: number;
  score: number;
  hitUntil: number;
  isSelf?: boolean;
};

export type MeteorBurst = {
  id: string;
  x: number;
  y: number;
  startedAt: number;
};

type PresencePayload = {
  seatId: string;
  displayName: string;
  avatarKind: AvatarKind;
  x: number;
  y: number;
  promptReady: boolean;
  inArena: boolean;
  lives: number;
  score: number;
  hitUntil: number;
};

const MAX_LIVES = 3;
const HIT_STUN_MS = 1_200;
const SCORE_TICK_MS = 1_000;
const METEOR_DESTROY_SCORE = 8;
function channelName(slug: string) {
  return `match:${slug}:cursor-arena`;
}

function toPlayer(p: PresencePayload, selfId: string | null): CursorPlayer {
  const meta = AVATAR_META[p.avatarKind] ?? AVATAR_META["mini-dev"];
  return {
    ...p,
    accent: meta.accent,
    isSelf: p.seatId === selfId,
  };
}

export function useCursorArena(options: {
  slug: string;
  roundIndex: number;
  arenaStartMs: number | null;
  seatId: string | null;
  displayName: string | null;
  avatarKind: AvatarKind | null;
  active: boolean;
  inArena: boolean;
  promptReady: boolean;
}) {
  const [players, setPlayers] = useState<CursorPlayer[]>([]);
  const [connected, setConnected] = useState(false);
  const [localPos, setLocalPos] = useState({ x: 500, y: 400 });
  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [hitUntil, setHitUntil] = useState(0);
  const [meteors, setMeteors] = useState<ArenaMeteor[]>([]);
  const [bursts, setBursts] = useState<MeteorBurst[]>([]);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const playersRef = useRef<Map<string, CursorPlayer>>(new Map());
  const seatIdRef = useRef(options.seatId);
  const destroyedMeteorIdsRef = useRef(new Set<string>());
  const stateRef = useRef({
    displayName: options.displayName,
    avatarKind: options.avatarKind,
    inArena: options.inArena,
    promptReady: options.promptReady,
    localPos,
    lives,
    score,
    hitUntil,
  });

  seatIdRef.current = options.seatId;
  stateRef.current = {
    displayName: options.displayName,
    avatarKind: options.avatarKind,
    inArena: options.inArena,
    promptReady: options.promptReady,
    localPos,
    lives,
    score,
    hitUntil,
  };

  const arenaStartMs = options.arenaStartMs;

  useEffect(() => {
    destroyedMeteorIdsRef.current = new Set();
    setBursts([]);
    setLives(MAX_LIVES);
    setScore(0);
    setHitUntil(0);
  }, [options.slug, options.roundIndex, arenaStartMs]);

  const addBurst = useCallback((x: number, y: number, id: string) => {
    setBursts((prev) => [...prev, { id, x, y, startedAt: Date.now() }]);
  }, []);

  const markMeteorDestroyed = useCallback(
    (meteorId: string, x: number, y: number, awardScore: boolean) => {
      if (destroyedMeteorIdsRef.current.has(meteorId)) return false;
      destroyedMeteorIdsRef.current.add(meteorId);
      addBurst(x, y, `${meteorId}-${Date.now()}`);
      if (awardScore) {
        setScore((prev) => prev + METEOR_DESTROY_SCORE);
      }
      return true;
    },
    [addBurst],
  );

  const syncPresence = useCallback((state: Record<string, PresencePayload[]>) => {
    const map = new Map<string, CursorPlayer>();
    for (const key of Object.keys(state)) {
      const entries = state[key];
      if (!entries?.length) continue;
      const p = toPlayer(entries[0]!, seatIdRef.current);
      map.set(p.seatId, p);
    }
    playersRef.current = map;
    setPlayers(Array.from(map.values()));
  }, []);

  useEffect(() => {
    if (!options.active || !options.seatId || !isSupabaseConfigured()) {
      setConnected(false);
      return;
    }

    const supabase = getSupabase();
    if (!supabase) return;

    const seatId = options.seatId;
    const channel = supabase.channel(channelName(options.slug), {
      config: {
        presence: { key: `seat:${seatId}` },
        broadcast: { self: false },
      },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        syncPresence(channel.presenceState<PresencePayload>());
      })
      .on("presence", { event: "join" }, () => {
        syncPresence(channel.presenceState<PresencePayload>());
      })
      .on("presence", { event: "leave" }, () => {
        syncPresence(channel.presenceState<PresencePayload>());
      })
      .on("broadcast", { event: "cursor" }, ({ payload }) => {
        const data = payload as { seatId: string; x: number; y: number };
        const map = new Map(playersRef.current);
        const existing = map.get(data.seatId);
        if (!existing) return;
        map.set(data.seatId, { ...existing, x: data.x, y: data.y });
        playersRef.current = map;
        setPlayers(Array.from(map.values()));
      })
      .on("broadcast", { event: "meteor_destroyed" }, ({ payload }) => {
        const data = payload as { meteorId: string; x: number; y: number };
        markMeteorDestroyed(data.meteorId, data.x, data.y, false);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setConnected(true);
          const s = stateRef.current;
          await channel.track({
            seatId,
            displayName: s.displayName ?? "Jogador",
            avatarKind: s.avatarKind ?? "mini-dev",
            x: s.localPos.x,
            y: s.localPos.y,
            promptReady: s.promptReady,
            inArena: s.inArena,
            lives: s.lives,
            score: s.score,
            hitUntil: s.hitUntil,
          } satisfies PresencePayload);
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
          setConnected(false);
        }
      });

    channelRef.current = channel;

    return () => {
      setConnected(false);
      void channel.untrack();
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [options.active, options.slug, options.seatId, syncPresence, markMeteorDestroyed]);

  const pushPresence = useCallback(() => {
    const channel = channelRef.current;
    const seatId = seatIdRef.current;
    if (!channel || !seatId || !connected) return;

    const s = stateRef.current;
    const payload: PresencePayload = {
      seatId,
      displayName: s.displayName ?? "Jogador",
      avatarKind: s.avatarKind ?? "mini-dev",
      x: s.localPos.x,
      y: s.localPos.y,
      promptReady: s.promptReady,
      inArena: s.inArena,
      lives: s.lives,
      score: s.score,
      hitUntil: s.hitUntil,
    };

    void channel.track(payload);

    const map = new Map(playersRef.current);
    map.set(seatId, toPlayer(payload, seatId));
    playersRef.current = map;
    setPlayers(Array.from(map.values()));
  }, [connected]);

  useEffect(() => {
    pushPresence();
  }, [
    pushPresence,
    options.inArena,
    options.promptReady,
    options.displayName,
    options.avatarKind,
    localPos.x,
    localPos.y,
    lives,
    score,
    hitUntil,
  ]);

  const broadcastCursor = useCallback((x: number, y: number) => {
    const channel = channelRef.current;
    const seatId = seatIdRef.current;
    if (!channel || !seatId) return;
    void channel.send({
      type: "broadcast",
      event: "cursor",
      payload: { seatId, x, y },
    });
  }, []);

  const handlePointerMove = useCallback(
    (x: number, y: number) => {
      if (!options.inArena) return;
      setLocalPos({ x, y });
      broadcastCursor(x, y);
    },
    [options.inArena, broadcastCursor],
  );

  const destroyMeteorByShot = useCallback(
    (meteorId: string, x: number, y: number) => {
      const destroyed = markMeteorDestroyed(meteorId, x, y, true);
      if (!destroyed) return;

      const channel = channelRef.current;
      const seatId = seatIdRef.current;
      if (channel && seatId) {
        void channel.send({
          type: "broadcast",
          event: "meteor_destroyed",
          payload: { meteorId, x, y, seatId },
        });
      }
    },
    [markMeteorDestroyed],
  );

  useEffect(() => {
    if (!options.inArena || arenaStartMs == null) return;

    let raf = 0;
    let lastScoreTick = Date.now();
    const hitCooldown = new Set<string>();

    const tick = () => {
      const now = Date.now();
      const activeMeteors = getArenaMeteors(
        options.slug,
        options.roundIndex,
        now,
        arenaStartMs,
      ).filter((m) => !destroyedMeteorIdsRef.current.has(m.id));
      setMeteors(activeMeteors);
      setBursts((prev) => prev.filter((b) => now - b.startedAt < BURST_DURATION_MS + 50));

      const s = stateRef.current;
      const stunned = now < s.hitUntil;

      if (!stunned && s.lives > 0) {
        for (const meteor of activeMeteors) {
          if (isInsideMeteor(s.localPos.x, s.localPos.y, meteor, now)) {
            const key = meteor.id;
            if (!hitCooldown.has(key)) {
              hitCooldown.add(key);
              setTimeout(() => hitCooldown.delete(key), 800);
              setLives((prev) => Math.max(0, prev - 1));
              setHitUntil(now + HIT_STUN_MS);
            }
            break;
          }
        }
      }

      if (!stunned && s.lives > 0 && now - lastScoreTick >= SCORE_TICK_MS) {
        lastScoreTick = now;
        setScore((prev) => prev + 1);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [options.inArena, options.slug, options.roundIndex, arenaStartMs]);

  const selfPlayer: CursorPlayer | null = options.seatId
    ? {
        seatId: options.seatId,
        displayName: options.displayName ?? "Você",
        avatarKind: options.avatarKind ?? "mini-dev",
        accent: AVATAR_META[options.avatarKind ?? "mini-dev"].accent,
        x: localPos.x,
        y: localPos.y,
        promptReady: options.promptReady,
        inArena: options.inArena,
        lives,
        score,
        hitUntil,
        isSelf: true,
      }
    : null;

  const mergedPlayers = useMemoPlayers(players, selfPlayer);

  return {
    players: mergedPlayers,
    meteors,
    bursts,
    connected,
    realtimeEnabled: isSupabaseConfigured(),
    localPos,
    lives,
    score,
    hitUntil,
    handlePointerMove,
    destroyMeteorByShot,
  };
}

function useMemoPlayers(players: CursorPlayer[], self: CursorPlayer | null) {
  if (!self) return players;
  const map = new Map(players.map((p) => [p.seatId, p]));
  map.set(self.seatId, self);
  return Array.from(map.values()).filter((p) => p.inArena && p.promptReady);
}
