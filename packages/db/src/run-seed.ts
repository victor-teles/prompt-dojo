import dotenv from "dotenv";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Load env from apps/web (same as drizzle.config.ts) before @prompt-dojo/env validates.
dotenv.config({
  path: resolve(fileURLToPath(new URL(".", import.meta.url)), "../../../apps/web/.env"),
});

const { seedPalestraTasks } = await import("./seed");

await seedPalestraTasks();
console.log("Palestra tasks seeded.");