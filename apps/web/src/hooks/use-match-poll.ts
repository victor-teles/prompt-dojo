import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/utils/trpc";

export function useMatchState(
  slug: string,
  options: { seatToken?: string | null; facilitatorToken?: string | null; enabled?: boolean },
) {
  const trpc = useTRPC();
  const interval =
    options.facilitatorToken || options.seatToken ? 1500 : 3000;

  return useQuery({
    ...trpc.game.getState.queryOptions({
      slug,
      seatToken: options.seatToken ?? undefined,
      facilitatorToken: options.facilitatorToken ?? undefined,
    }),
    enabled: options.enabled !== false && slug.length > 0,
    refetchInterval: interval,
  });
}