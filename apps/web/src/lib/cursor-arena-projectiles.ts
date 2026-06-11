import {
  isMeteorInPlayArea,
  meteorHitRadius,
  meteorPosition,
  type ArenaMeteor,
} from "@/lib/cursor-arena-meteors";

export type ArenaProjectile = {
  id: string;
  fromX: number;
  fromY: number;
  dirX: number;
  dirY: number;
  spawnedAt: number;
};

export const PROJECTILE_SPEED = 2.4;
export const PROJECTILE_MAX_MS = 1_200;
export const PROJECTILE_HIT_R = 22;
export const PROJECTILE_SPAWN_IMMUNITY_MS = 70;
const SPAWN_OFFSET = 32;

export function createProjectile(
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
  spawnedAt: number,
): ArenaProjectile {
  let dx = targetX - fromX;
  let dy = targetY - fromY;
  let len = Math.hypot(dx, dy);

  if (len < 8) {
    dx = 0;
    dy = -1;
    len = 1;
  }

  const dirX = dx / len;
  const dirY = dy / len;

  return {
    id: `p-${spawnedAt}-${Math.random().toString(36).slice(2, 7)}`,
    fromX: fromX + dirX * SPAWN_OFFSET,
    fromY: fromY + dirY * SPAWN_OFFSET,
    dirX,
    dirY,
    spawnedAt,
  };
}

export function isProjectileActive(projectile: ArenaProjectile, now: number): boolean {
  const elapsed = now - projectile.spawnedAt;
  if (elapsed > PROJECTILE_MAX_MS) return false;
  const pos = projectilePosition(projectile, now);
  return pos.x >= -40 && pos.x <= 1040 && pos.y >= -40 && pos.y <= 1040;
}

export function projectilePosition(
  projectile: ArenaProjectile,
  now: number,
): { x: number; y: number } {
  const dist = (now - projectile.spawnedAt) * PROJECTILE_SPEED;
  return {
    x: projectile.fromX + projectile.dirX * dist,
    y: projectile.fromY + projectile.dirY * dist,
  };
}

function segmentHitsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ddx = x1 - cx;
    const ddy = y1 - cy;
    return ddx * ddx + ddy * ddy <= r * r;
  }

  let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  const ddx = px - cx;
  const ddy = py - cy;
  return ddx * ddx + ddy * ddy <= r * r;
}

export function findMeteorHitByProjectile(
  projectile: ArenaProjectile,
  meteors: ArenaMeteor[],
  now: number,
): ArenaMeteor | null {
  if (now - projectile.spawnedAt < PROJECTILE_SPAWN_IMMUNITY_MS) return null;

  const elapsed = now - projectile.spawnedAt;
  const lookbackMs = 40;
  const prevElapsed = Math.max(0, elapsed - lookbackMs);
  const x1 = projectile.fromX + projectile.dirX * prevElapsed * PROJECTILE_SPEED;
  const y1 = projectile.fromY + projectile.dirY * prevElapsed * PROJECTILE_SPEED;
  const x2 = projectile.fromX + projectile.dirX * elapsed * PROJECTILE_SPEED;
  const y2 = projectile.fromY + projectile.dirY * elapsed * PROJECTILE_SPEED;

  let closest: ArenaMeteor | null = null;
  let closestDist = Infinity;

  for (const meteor of meteors) {
    if (!isMeteorInPlayArea(meteor, now)) continue;

    const pos = meteorPosition(meteor, now);
    const r = meteorHitRadius(meteor, now) + PROJECTILE_HIT_R;
    if (!segmentHitsCircle(x1, y1, x2, y2, pos.x, pos.y, r)) continue;

    const bullet = projectilePosition(projectile, now);
    const distSq = (bullet.x - pos.x) ** 2 + (bullet.y - pos.y) ** 2;
    if (distSq < closestDist) {
      closest = meteor;
      closestDist = distSq;
    }
  }

  return closest;
}
