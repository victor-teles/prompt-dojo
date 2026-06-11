import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTRPC } from "@/utils/trpc";

const STEP = 36;
const MIN = 40;
const MAX = 960;
const SYNC_THROTTLE_MS = 80;
const SERVER_IGNORE_MS = 400;

function clamp(n: number) {
  return Math.min(MAX, Math.max(MIN, n));
}

export function defaultSpawnPosition(seatId: string) {
  let hash = 0;
  for (let i = 0; i < seatId.length; i++) {
    hash = seatId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return {
    x: 200 + (Math.abs(hash) % 600),
    y: 150 + (Math.abs(hash >> 8) % 500),
  };
}

export function useAvatarMovement(options: {
  slug: string;
  seatToken: string | null;
  seatId: string | null;
  active: boolean;
  serverX?: number | null;
  serverY?: number | null;
  onMove?: (x: number, y: number) => void;
}) {
  const trpc = useTRPC();
  const [pos, setPos] = useState({ x: 500, y: 500 });
  const posRef = useRef(pos);
  const lastSent = useRef(0);
  const lastLocalMove = useRef(0);
  const initialized = useRef(false);

  const moveAvatar = useMutation(trpc.game.moveAvatar.mutationOptions());

  // Initialize from server once; avoid snap-back during local movement
  useEffect(() => {
    if (!options.seatId) {
      initialized.current = false;
      return;
    }

    if (options.serverX != null && options.serverY != null) {
      const recentlyMoved = Date.now() - lastLocalMove.current < SERVER_IGNORE_MS;
      if (!initialized.current || !recentlyMoved) {
        const next = { x: options.serverX, y: options.serverY };
        setPos(next);
        posRef.current = next;
        initialized.current = true;
      }
    } else if (!initialized.current) {
      const next = defaultSpawnPosition(options.seatId);
      setPos(next);
      posRef.current = next;
      initialized.current = true;
    }
  }, [options.seatId, options.serverX, options.serverY]);

  const syncPosition = useCallback(
    (x: number, y: number) => {
      if (!options.active || !options.seatToken) return;
      const now = Date.now();
      if (now - lastSent.current < SYNC_THROTTLE_MS) return;
      lastSent.current = now;
      moveAvatar.mutate({
        slug: options.slug,
        seatToken: options.seatToken,
        x,
        y,
      });
    },
    [options.active, options.seatToken, options.slug, moveAvatar],
  );

  const applyMove = useCallback(
    (dx: number, dy: number) => {
      const next = {
        x: clamp(posRef.current.x + dx),
        y: clamp(posRef.current.y + dy),
      };
      posRef.current = next;
      lastLocalMove.current = Date.now();
      setPos(next);
      options.onMove?.(next.x, next.y);
      syncPosition(next.x, next.y);
    },
    [syncPosition, options.onMove],
  );

  const handleKey = useCallback(
    (key: string, event?: { preventDefault: () => void }) => {
      if (!options.active) return false;

      const map: Record<string, [number, number]> = {
        ArrowUp: [0, -STEP],
        ArrowDown: [0, STEP],
        ArrowLeft: [-STEP, 0],
        ArrowRight: [STEP, 0],
      };
      const delta = map[key];
      if (!delta) return false;

      event?.preventDefault();
      applyMove(delta[0], delta[1]);
      return true;
    },
    [options.active, applyMove],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (handleKey(e.key, e)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    [handleKey],
  );

  useEffect(() => {
    if (!options.active) return;

    const onWindowKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("textarea, input, select, [contenteditable=true]")) {
        return;
      }
      if (handleKey(e.key, e)) {
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", onWindowKey);
    return () => window.removeEventListener("keydown", onWindowKey);
  }, [options.active, handleKey]);

  return { pos, onKeyDown };
}
