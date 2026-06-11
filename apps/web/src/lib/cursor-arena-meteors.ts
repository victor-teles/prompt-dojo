export type ArenaMeteor = {
  id: string;
  x: number;
  startY: number;
  endY: number;
  radius: number;
  spawnAt: number;
  landAt: number;
  spin: number;
};

const WAVE_MS = 1_800;
const MIN_FALL_MS = 2_600;
const MAX_FALL_MS = 3_600;
const FIRST_METEOR_DELAY_MS = 900;
const SPAWN_ABOVE = -100;
const EXIT_BELOW = 1_050;

function seeded(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43_758.5453;
  return x - Math.floor(x);
}

function hashSlugRound(slug: string, roundIndex: number, wave: number) {
  let h = wave;
  const key = `${slug}:${roundIndex}`;
  for (let i = 0; i < key.length; i++) {
    h = (h << 5) - h + key.charCodeAt(i);
    h |= 0;
  }
  return h;
}

export function meteorFallProgress(meteor: ArenaMeteor, now: number): number {
  const duration = meteor.landAt - meteor.spawnAt;
  if (duration <= 0) return 1;
  return Math.min(1, Math.max(0, (now - meteor.spawnAt) / duration));
}

export function meteorPosition(meteor: ArenaMeteor, now: number): { x: number; y: number } {
  const t = meteorFallProgress(meteor, now);
  return {
    x: meteor.x,
    y: meteor.startY + (meteor.endY - meteor.startY) * t,
  };
}

/** Deterministic falling meteors shared by every client in the match */
export function getArenaMeteors(
  slug: string,
  roundIndex: number,
  now: number,
  arenaStartMs: number,
): ArenaMeteor[] {
  const elapsed = now - arenaStartMs;
  if (elapsed < FIRST_METEOR_DELAY_MS) return [];

  const adjusted = elapsed - FIRST_METEOR_DELAY_MS;
  const firstWave = Math.max(0, Math.floor(adjusted / WAVE_MS) - 2);
  const lastWave = Math.floor(adjusted / WAVE_MS) + 2;
  const meteors: ArenaMeteor[] = [];

  for (let wave = firstWave; wave <= lastWave; wave++) {
    const seed = hashSlugRound(slug, roundIndex, wave);
    const spawnAt = arenaStartMs + FIRST_METEOR_DELAY_MS + wave * WAVE_MS;
    const fallMs = MIN_FALL_MS + seeded(seed + 3) * (MAX_FALL_MS - MIN_FALL_MS);
    const landAt = spawnAt + fallMs;
    if (now > landAt + 250) continue;

    meteors.push({
      id: `m-${wave}`,
      x: 100 + seeded(seed) * 800,
      startY: SPAWN_ABOVE,
      endY: EXIT_BELOW,
      radius: 36 + seeded(seed + 2) * 28,
      spawnAt,
      landAt,
      spin: -25 + seeded(seed + 9) * 50,
    });

    if (seeded(seed + 4) > 0.55) {
      const staggerMs = 500 + Math.floor(seeded(seed + 5) * 400);
      const spawnAt2 = spawnAt + staggerMs;
      const landAt2 = spawnAt2 + fallMs * (0.9 + seeded(seed + 6) * 0.2);
      if (now <= landAt2 + 250) {
        meteors.push({
          id: `m-${wave}-2`,
          x: 100 + seeded(seed + 7) * 800,
          startY: SPAWN_ABOVE,
          endY: EXIT_BELOW,
          radius: 32 + seeded(seed + 8) * 24,
          spawnAt: spawnAt2,
          landAt: landAt2,
          spin: -25 + seeded(seed + 10) * 50,
        });
      }
    }
  }

  return meteors;
}

export function meteorHitRadius(meteor: ArenaMeteor, now: number): number {
  const t = meteorFallProgress(meteor, now);
  return meteor.radius * (0.9 + t * 0.2);
}

export function isMeteorInPlayArea(meteor: ArenaMeteor, now: number): boolean {
  const { y } = meteorPosition(meteor, now);
  return y >= 40 && y <= 920;
}

export function isInsideMeteor(
  x: number,
  y: number,
  meteor: ArenaMeteor,
  now: number,
  aimBonus = 1,
): boolean {
  if (!isMeteorInPlayArea(meteor, now)) return false;
  const pos = meteorPosition(meteor, now);
  const r = meteorHitRadius(meteor, now) * aimBonus;
  const dx = x - pos.x;
  const dy = y - pos.y;
  return dx * dx + dy * dy <= r * r;
}

