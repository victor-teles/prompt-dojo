const SEAT_KEY = (slug: string) => `prompt-dojo:seat:${slug}`;

export function getSeatToken(slug: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SEAT_KEY(slug));
}

export function setSeatToken(slug: string, token: string) {
  localStorage.setItem(SEAT_KEY(slug), token);
}

export function clearSeatToken(slug: string) {
  localStorage.removeItem(SEAT_KEY(slug));
}