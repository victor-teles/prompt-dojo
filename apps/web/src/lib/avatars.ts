export const AVATAR_KINDS = ["robo", "gato", "foguete", "fantasma", "mini-dev"] as const;

export type AvatarKind = (typeof AVATAR_KINDS)[number];

export const AVATAR_META: Record<
  AvatarKind,
  { label: string; accent: string }
> = {
  robo: { label: "Robô", accent: "hsl(200 80% 45%)" },
  gato: { label: "Gato", accent: "hsl(35 90% 42%)" },
  foguete: { label: "Foguete", accent: "hsl(280 70% 50%)" },
  fantasma: { label: "Fantasma", accent: "hsl(160 50% 40%)" },
  "mini-dev": { label: "Mini dev", accent: "hsl(220 65% 48%)" },
};