export const METEOR_ROCK_SPRITE = "/sprites/meteor-rock.png";
export const DESTROY_FLAME_SPRITE = "/sprites/destroy-flame.png";

export const DESTROY_FLAME_COLS = 5;
export const DESTROY_FLAME_FRAME_COUNT = 25;
export const DESTROY_FLAME_SHEET_W = 640;
export const DESTROY_FLAME_SHEET_H = 640;
export const DESTROY_FLAME_FRAME_W = 128;
export const DESTROY_FLAME_FRAME_H = 128;

export const BURST_FRAME_MS = 16;
export const BURST_DURATION_MS = DESTROY_FLAME_FRAME_COUNT * BURST_FRAME_MS;

export function destroyFlameFrameIndex(elapsed: number): number {
  return Math.max(
    0,
    Math.min(DESTROY_FLAME_FRAME_COUNT - 1, Math.floor(elapsed / BURST_FRAME_MS)),
  );
}

export function destroyFlameBackgroundStyle(
  frameIndex: number,
  displaySize: number,
): {
  backgroundImage: string;
  backgroundRepeat: "no-repeat";
  backgroundPosition: string;
  backgroundSize: string;
  width: number;
  height: number;
} {
  const col = frameIndex % DESTROY_FLAME_COLS;
  const row = Math.floor(frameIndex / DESTROY_FLAME_COLS);
  const scale = displaySize / DESTROY_FLAME_FRAME_W;

  return {
    backgroundImage: `url(${DESTROY_FLAME_SPRITE})`,
    backgroundRepeat: "no-repeat",
    backgroundPosition: `${-col * DESTROY_FLAME_FRAME_W * scale}px ${-row * DESTROY_FLAME_FRAME_H * scale}px`,
    backgroundSize: `${DESTROY_FLAME_SHEET_W * scale}px ${DESTROY_FLAME_SHEET_H * scale}px`,
    width: displaySize,
    height: displaySize,
  };
}
