const ADJECTIVES = [
  "Astuto",
  "Bravo",
  "Calmo",
  "Doido",
  "Esperto",
  "Feroz",
  "Gentil",
  "Hábil",
  "Ímpeto",
  "Jovial",
  "Ligeiro",
  "Místico",
  "Nobre",
  "Ousado",
  "Pícaro",
  "Quente",
  "Rápido",
  "Sábio",
  "Tímido",
  "Único",
  "Veloz",
  "Zen",
] as const;

const NOUNS = [
  "Abacaxi",
  "Biscoito",
  "Café",
  "Dragão",
  "Esquilo",
  "Foguinho",
  "Gato",
  "Hacker",
  "Iguana",
  "Javali",
  "Kiwi",
  "Lobo",
  "Mago",
  "Ninja",
  "Ostra",
  "Panda",
  "Quokka",
  "Robô",
  "Sushi",
  "Tatu",
  "Urso",
  "Viking",
  "Waffle",
  "Xerife",
  "Yak",
  "Zebra",
] as const;

const MAX_LEN = 24;

function randomItem<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

/** Playful alias like "Astuto Panda" or "Místico Robô" */
export function randomDisplayName(): string {
  const adj = randomItem(ADJECTIVES);
  const noun = randomItem(NOUNS);
  const name = `${adj} ${noun}`;
  return name.length <= MAX_LEN ? name : noun.slice(0, MAX_LEN);
}

/** Pick a unique alias for a match, appending a number if needed */
export function pickUniqueDisplayName(taken: Set<string>): string {
  const takenLower = new Set([...taken].map((n) => n.toLowerCase()));

  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = randomDisplayName();
    if (!takenLower.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  for (let i = 2; i < 1000; i++) {
    const base = randomDisplayName();
    const suffix = ` ${i}`;
    const candidate =
      base.length + suffix.length <= MAX_LEN
        ? `${base}${suffix}`
        : `${base.slice(0, MAX_LEN - suffix.length)}${suffix}`;
    if (!takenLower.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return `Dojo ${Date.now() % 10000}`.slice(0, MAX_LEN);
}
