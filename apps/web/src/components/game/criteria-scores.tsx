import { CRITERION_LABELS } from "@/lib/criteria";

type Scores = Record<keyof typeof CRITERION_LABELS, number>;

const MAX: Record<keyof typeof CRITERION_LABELS, number> = {
  contexto: 20,
  objetivo: 20,
  restricoes: 20,
  exemplos: 15,
  criteriosAceitacao: 20,
  clareza: 5,
};

export function CriteriaScores({
  scores,
  feedback,
}: {
  scores: Scores;
  feedback?: Record<keyof typeof CRITERION_LABELS, string>;
}) {
  return (
    <div className="space-y-2">
      {(Object.keys(CRITERION_LABELS) as Array<keyof typeof CRITERION_LABELS>).map(
        (key) => (
          <div key={key} className="rounded-md border px-3 py-2 text-sm">
            <div className="flex justify-between font-medium">
              <span>{CRITERION_LABELS[key]}</span>
              <span className="font-mono">
                {scores[key]}/{MAX[key]}
              </span>
            </div>
            {feedback?.[key] ? (
              <p className="text-muted-foreground mt-1 text-xs">{feedback[key]}</p>
            ) : null}
          </div>
        ),
      )}
    </div>
  );
}