import { useRef, useState } from "react";
import { Keyboard } from "lucide-react";

import { AvatarGlyph } from "@/components/game/avatar-glyph";
import type { AvatarKind } from "@/lib/avatars";
import { AVATAR_META } from "@/lib/avatars";

export type FloatingPeer = {
  seatId: string;
  displayName: string;
  avatarKind: AvatarKind;
  x: number;
  y: number;
  isTyping: boolean;
  charCount: number;
  isSelf?: boolean;
};

export function FloatingAvatarsArena({
  peers,
  focusable = false,
  onKeyDown,
  liveIndicator,
}: {
  peers: FloatingPeer[];
  focusable?: boolean;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  liveIndicator?: "realtime" | "polling" | "offline";
}) {
  const arenaRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);

  const sortedPeers = [...peers].sort((a, b) => a.y - b.y);

  return (
    <div className="dojo-arena-shell">
      <div className="dojo-arena-toolbar">
        <div className="flex items-center gap-2">
          <LiveStatus indicator={liveIndicator} playerCount={peers.length} />
        </div>
        {focusable ? (
          <div className="hidden items-center gap-1 sm:flex">
            <kbd className="dojo-kbd">↑</kbd>
            <kbd className="dojo-kbd">↓</kbd>
            <kbd className="dojo-kbd">←</kbd>
            <kbd className="dojo-kbd">→</kbd>
            <span className="text-muted-foreground ml-1 text-xs">mover</span>
          </div>
        ) : null}
      </div>

      <div
        ref={arenaRef}
        tabIndex={focusable ? 0 : undefined}
        role={focusable ? "application" : undefined}
        aria-label={focusable ? "Dojo ao vivo. Clique aqui e use as setas para mover seu personagem." : undefined}
        onKeyDown={onKeyDown}
        onClick={() => focusable && arenaRef.current?.focus()}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={`dojo-arena ${focusable ? "dojo-arena--focusable" : ""} ${focused ? "dojo-arena--focused" : ""}`}
      >
        <div className="dojo-arena-floor" aria-hidden />

        {peers.length === 0 ? (
          <div className="dojo-arena-empty">
            <p className="text-foreground text-sm font-medium">Você é o primeiro aqui</p>
            <p className="text-muted-foreground mt-1 max-w-[240px] text-center text-xs leading-relaxed">
              Quando outros entrarem, os personagens aparecem neste espaço.
            </p>
          </div>
        ) : (
          sortedPeers.map((peer) => <DojoCharacter key={peer.seatId} peer={peer} />)
        )}

        {focusable && !focused ? (
          <div className="dojo-arena-focus-hint">
            <Keyboard className="size-3.5 shrink-0" aria-hidden />
            <span>Clique para mover com as setas</span>
          </div>
        ) : null}
      </div>

      {peers.length > 0 ? (
        <div className="dojo-roster" aria-label={`${peers.length} jogadores no dojo`}>
          {peers.slice(0, 8).map((peer) => {
            const meta = AVATAR_META[peer.avatarKind] ?? AVATAR_META["mini-dev"];
            return (
              <span
                key={peer.seatId}
                className={`dojo-roster-chip ${peer.isSelf ? "dojo-roster-chip--self" : ""}`}
                title={peer.displayName}
                style={{ "--chip-accent": meta.accent } as React.CSSProperties}
              >
                <AvatarGlyph kind={peer.avatarKind} size={18} />
                <span className="max-w-[72px] truncate">{peer.isSelf ? "Você" : peer.displayName}</span>
                {peer.isTyping ? <span className="dojo-typing-dot" aria-hidden /> : null}
              </span>
            );
          })}
          {peers.length > 8 ? (
            <span className="text-muted-foreground text-xs">+{peers.length - 8}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function LiveStatus({
  indicator,
  playerCount,
}: {
  indicator?: "realtime" | "polling" | "offline";
  playerCount: number;
}) {
  const label =
    indicator === "realtime"
      ? "Ao vivo"
      : indicator === "polling"
        ? "Sincronizando"
        : "Modo local";

  const dotClass =
    indicator === "realtime"
      ? "dojo-live-dot dojo-live-dot--on"
      : indicator === "polling"
        ? "dojo-live-dot dojo-live-dot--sync"
        : "dojo-live-dot";

  return (
    <div className="flex items-center gap-2">
      <span className="bg-muted/80 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
        <span className={dotClass} aria-hidden />
        {label}
      </span>
      <span className="text-muted-foreground text-xs">
        {playerCount} {playerCount === 1 ? "jogador" : "jogadores"}
      </span>
    </div>
  );
}

function DojoCharacter({ peer }: { peer: FloatingPeer }) {
  const meta = AVATAR_META[peer.avatarKind] ?? AVATAR_META["mini-dev"];
  const size = peer.isSelf ? 44 : 38;

  return (
    <div
      className={`dojo-character ${peer.isSelf ? "dojo-character--self" : ""} ${peer.isTyping ? "dojo-character--typing" : ""}`}
      style={{
        transform: `translate(calc(${peer.x / 10}% - 50%), calc(${peer.y / 10}% - 50%))`,
        zIndex: Math.round(peer.y),
      }}
    >
      {peer.isSelf ? <span className="dojo-character-spotlight" aria-hidden /> : null}

      <div
        className="dojo-character-body"
        style={{ "--character-accent": meta.accent } as React.CSSProperties}
      >
        <AvatarGlyph kind={peer.avatarKind} size={size} typing={peer.isTyping} />
      </div>

      <div className="dojo-character-label">
        <span className="dojo-character-name" title={peer.displayName}>
          {peer.isSelf ? "Você" : peer.displayName}
        </span>
        {peer.isTyping ? (
          <span className="dojo-character-typing" aria-label="Digitando">
            <TypingDots />
            {peer.charCount > 0 ? (
              <span className="text-muted-foreground font-mono text-[9px]">{peer.charCount}</span>
            ) : null}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <span className="dojo-typing-dots" aria-hidden>
      <span />
      <span />
      <span />
    </span>
  );
}
