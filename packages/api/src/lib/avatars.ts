export const AVATAR_KINDS = ["robo", "gato", "foguete", "fantasma", "mini-dev"] as const;

export type AvatarKind = (typeof AVATAR_KINDS)[number];

export function isAvatarKind(value: string): value is AvatarKind {
  return (AVATAR_KINDS as readonly string[]).includes(value);
}

export function randomAvatarKind(): AvatarKind {
  return AVATAR_KINDS[Math.floor(Math.random() * AVATAR_KINDS.length)]!;
}