import { useEffect, useRef, useState } from "react";

import type { FloatingPeer } from "@/components/game/floating-avatars-arena";

const LERP = 0.22;
const SNAP_THRESHOLD = 1.5;

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function needsSmoothing(
  peers: FloatingPeer[],
  posMap: Map<string, { x: number; y: number }>,
  selfSeatId: string | null,
) {
  return peers.some((peer) => {
    if (peer.seatId === selfSeatId) return false;
    const prev = posMap.get(peer.seatId);
    if (!prev) return true;
    return (
      Math.abs(peer.x - prev.x) >= SNAP_THRESHOLD || Math.abs(peer.y - prev.y) >= SNAP_THRESHOLD
    );
  });
}

export function useSmoothedPeers(peers: FloatingPeer[], selfSeatId: string | null) {
  const [smoothed, setSmoothed] = useState<FloatingPeer[]>(peers);
  const positionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const targetsRef = useRef(peers);
  targetsRef.current = peers;

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setSmoothed(peers);
      return;
    }

    let raf = 0;

    const tick = () => {
      const currentPeers = targetsRef.current;
      const posMap = positionsRef.current;

      const next: FloatingPeer[] = currentPeers.map((peer) => {
        const prev = posMap.get(peer.seatId) ?? { x: peer.x, y: peer.y };
        const isSelf = peer.seatId === selfSeatId;

        let x = peer.x;
        let y = peer.y;

        if (!isSelf) {
          x = lerp(prev.x, peer.x, LERP);
          y = lerp(prev.y, peer.y, LERP);
        }

        posMap.set(peer.seatId, { x, y });
        return { ...peer, x, y };
      });

      setSmoothed(next);

      if (needsSmoothing(currentPeers, posMap, selfSeatId)) {
        raf = requestAnimationFrame(tick);
      }
    };

    if (needsSmoothing(peers, positionsRef.current, selfSeatId)) {
      raf = requestAnimationFrame(tick);
    } else {
      setSmoothed(peers);
    }

    return () => cancelAnimationFrame(raf);
  }, [peers, selfSeatId]);

  return smoothed;
}
