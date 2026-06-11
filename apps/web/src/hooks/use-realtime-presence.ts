import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import type { FloatingPeer } from "@/components/game/floating-avatars-arena";
import type { AvatarKind } from "@/lib/avatars";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

export type PresencePayload = {
  seatId: string;
  displayName: string;
  avatarKind: AvatarKind;
  x: number;
  y: number;
  isTyping: boolean;
  charCount: number;
};

type BroadcastMove = {
  type: "move";
  seatId: string;
  x: number;
  y: number;
};

type BroadcastTyping = {
  type: "typing";
  seatId: string;
  isTyping: boolean;
  charCount: number;
};

type BroadcastEvent = BroadcastMove | BroadcastTyping;

function channelName(slug: string) {
  return `match:${slug}:presence`;
}

function presenceKey(seatId: string) {
  return `seat:${seatId}`;
}

export function useRealtimePresence(options: {
  slug: string;
  seatId: string | null;
  displayName: string | null;
  avatarKind: AvatarKind | null;
  active: boolean;
  initialPeers: FloatingPeer[];
  localPos: { x: number; y: number };
  isTyping: boolean;
  charCount: number;
}) {
  const [peers, setPeers] = useState<FloatingPeer[]>(options.initialPeers);
  const [connected, setConnected] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const peersRef = useRef<Map<string, FloatingPeer>>(new Map());
  const seatIdRef = useRef(options.seatId);
  const localRef = useRef({
    displayName: options.displayName,
    avatarKind: options.avatarKind,
    localPos: options.localPos,
    isTyping: options.isTyping,
    charCount: options.charCount,
  });

  seatIdRef.current = options.seatId;
  localRef.current = {
    displayName: options.displayName,
    avatarKind: options.avatarKind,
    localPos: options.localPos,
    isTyping: options.isTyping,
    charCount: options.charCount,
  };

  const syncFromPresence = useCallback((state: Record<string, PresencePayload[]>) => {
    const map = new Map(peersRef.current);
    for (const key of Object.keys(state)) {
      const entries = state[key];
      if (!entries?.length) continue;
      const p = entries[0]!;
      map.set(p.seatId, {
        seatId: p.seatId,
        displayName: p.displayName,
        avatarKind: p.avatarKind,
        x: p.x,
        y: p.y,
        isTyping: p.isTyping,
        charCount: p.charCount,
        isSelf: p.seatId === seatIdRef.current,
      });
    }
    peersRef.current = map;
    setPeers(Array.from(map.values()));
  }, []);

  useEffect(() => {
    if (connected) return;
    setPeers(options.initialPeers);
    const map = new Map<string, FloatingPeer>();
    for (const p of options.initialPeers) {
      map.set(p.seatId, p);
    }
    peersRef.current = map;
  }, [options.initialPeers, connected]);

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
        presence: { key: presenceKey(seatId) },
        broadcast: { self: false },
      },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        syncFromPresence(channel.presenceState<PresencePayload>());
      })
      .on("presence", { event: "join" }, () => {
        syncFromPresence(channel.presenceState<PresencePayload>());
      })
      .on("presence", { event: "leave" }, () => {
        syncFromPresence(channel.presenceState<PresencePayload>());
      })
      .on("broadcast", { event: "presence" }, ({ payload }) => {
        const event = payload as BroadcastEvent;
        const map = new Map(peersRef.current);
        const existing = map.get(event.seatId);
        if (!existing) return;

        if (event.type === "move") {
          map.set(event.seatId, { ...existing, x: event.x, y: event.y });
        } else {
          map.set(event.seatId, {
            ...existing,
            isTyping: event.isTyping,
            charCount: event.charCount,
          });
        }
        peersRef.current = map;
        setPeers(Array.from(map.values()));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setConnected(true);
          const local = localRef.current;
          await channel.track({
            seatId,
            displayName: local.displayName ?? "Jogador",
            avatarKind: local.avatarKind ?? "mini-dev",
            x: local.localPos.x,
            y: local.localPos.y,
            isTyping: local.isTyping,
            charCount: local.charCount,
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
  }, [options.active, options.slug, options.seatId, syncFromPresence]);

  useEffect(() => {
    const channel = channelRef.current;
    if (!channel || !connected || !options.seatId) return;

    const local = localRef.current;
    const payload: PresencePayload = {
      seatId: options.seatId,
      displayName: local.displayName ?? "Jogador",
      avatarKind: local.avatarKind ?? "mini-dev",
      x: local.localPos.x,
      y: local.localPos.y,
      isTyping: local.isTyping,
      charCount: local.charCount,
    };

    void channel.track(payload);

    const map = new Map(peersRef.current);
    const self = map.get(options.seatId);
    if (self) {
      map.set(options.seatId, {
        ...self,
        x: local.localPos.x,
        y: local.localPos.y,
        isTyping: local.isTyping,
        charCount: local.charCount,
        isSelf: true,
      });
      peersRef.current = map;
      setPeers(Array.from(map.values()));
    }
  }, [
    connected,
    options.seatId,
    options.localPos.x,
    options.localPos.y,
    options.isTyping,
    options.charCount,
    options.displayName,
    options.avatarKind,
  ]);

  const broadcastMove = useCallback((x: number, y: number) => {
    const channel = channelRef.current;
    const seatId = seatIdRef.current;
    if (!channel || !seatId) return;
    void channel.send({
      type: "broadcast",
      event: "presence",
      payload: { type: "move", seatId, x, y } satisfies BroadcastMove,
    });
  }, []);

  const broadcastTyping = useCallback((isTyping: boolean, charCount: number) => {
    const channel = channelRef.current;
    const seatId = seatIdRef.current;
    if (!channel || !seatId) return;
    void channel.send({
      type: "broadcast",
      event: "presence",
      payload: { type: "typing", seatId, isTyping, charCount } satisfies BroadcastTyping,
    });
  }, []);

  return {
    peers,
    connected,
    realtimeEnabled: isSupabaseConfigured(),
    broadcastMove,
    broadcastTyping,
  };
}
