import { Card, CardContent, CardHeader, CardTitle } from "@prompt-dojo/ui/components/card";

type Entry = { seatId: string; displayName: string; total: number };

export function RankingList({
  title,
  entries,
  highlightSeatId,
}: {
  title: string;
  entries: Entry[];
  highlightSeatId?: string | null;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {entries.length === 0 ? (
          <p className="text-muted-foreground text-sm">Aguardando pontuações…</p>
        ) : (
          entries.map((e, i) => (
            <div
              key={e.seatId}
              className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
                e.seatId === highlightSeatId ? "border-primary bg-primary/5" : ""
              }`}
            >
              <span>
                <span className="text-muted-foreground mr-2 font-mono">{i + 1}.</span>
                {e.displayName}
              </span>
              <span className="font-mono font-medium">{e.total}</span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}