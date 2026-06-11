import type { AvatarKind } from "@/lib/avatars";
import { AVATAR_META } from "@/lib/avatars";

export function AvatarGlyph({
  kind,
  size = 40,
  typing = false,
  className = "",
}: {
  kind: AvatarKind;
  size?: number;
  typing?: boolean;
  className?: string;
}) {
  const meta = AVATAR_META[kind] ?? AVATAR_META["mini-dev"];
  const pulse = typing ? "opacity-90" : "";

  if (kind === "robo") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        className={`${pulse} ${className}`}
        aria-hidden
      >
        <rect x="10" y="14" width="28" height="22" rx="4" fill={meta.accent} />
        <circle cx="18" cy="24" r="3" fill="white" />
        <circle cx="30" cy="24" r="3" fill="white" />
        <rect x="20" y="30" width="8" height="2" rx="1" fill="white" />
        <rect x="22" y="8" width="4" height="8" fill={meta.accent} />
        <circle cx="24" cy="6" r="3" fill={meta.accent} />
      </svg>
    );
  }
  if (kind === "gato") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        className={`${pulse} ${className}`}
        aria-hidden
      >
        <path
          d="M8 20 L14 8 L18 18 L30 18 L34 8 L40 20 L40 34 Q24 42 8 34 Z"
          fill={meta.accent}
        />
        <circle cx="18" cy="26" r="2" fill="white" />
        <circle cx="30" cy="26" r="2" fill="white" />
        <path d="M22 30 Q24 32 26 30" stroke="white" strokeWidth="1.5" fill="none" />
      </svg>
    );
  }
  if (kind === "foguete") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        className={`${pulse} ${className}`}
        aria-hidden
      >
        <path d="M24 6 L32 28 L28 28 L28 38 L20 38 L20 28 L16 28 Z" fill={meta.accent} />
        <circle cx="24" cy="18" r="4" fill="white" opacity="0.9" />
        <path d="M16 32 L12 40 M32 32 L36 40" stroke={meta.accent} strokeWidth="2" />
      </svg>
    );
  }
  if (kind === "fantasma") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        className={`${pulse} ${className}`}
        aria-hidden
      >
        <path
          d="M24 8 Q36 8 38 22 L38 38 Q32 34 28 38 Q24 42 20 38 Q16 34 10 38 L10 22 Q12 8 24 8"
          fill={meta.accent}
          opacity="0.9"
        />
        <circle cx="19" cy="22" r="2.5" fill="#1a1a2e" />
        <circle cx="29" cy="22" r="2.5" fill="#1a1a2e" />
        <ellipse cx="24" cy="28" rx="2" ry="3" fill="#1a1a2e" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={`${pulse} ${className}`}
      aria-hidden
    >
      <circle cx="24" cy="14" r="8" fill={meta.accent} />
      <path d="M12 40 Q12 28 24 28 Q36 28 36 40" fill={meta.accent} />
      <rect
        x="30"
        y="30"
        width="12"
        height="8"
        rx="1"
        fill="hsl(var(--muted))"
        stroke={meta.accent}
      />
      <rect x="32" y="32" width="8" height="4" fill="hsl(var(--primary)/0.4)" />
    </svg>
  );
}
