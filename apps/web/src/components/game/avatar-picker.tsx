import { AvatarGlyph } from "@/components/game/avatar-glyph";
import type { AvatarKind } from "@/lib/avatars";
import { AVATAR_KINDS, AVATAR_META } from "@/lib/avatars";

export function AvatarPicker({
  value,
  onChange,
}: {
  value: AvatarKind;
  onChange: (kind: AvatarKind) => void;
}) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {AVATAR_KINDS.map((kind) => {
        const meta = AVATAR_META[kind];
        const selected = value === kind;
        return (
          <button
            key={kind}
            type="button"
            onClick={() => onChange(kind)}
            className={`flex flex-col items-center gap-1 rounded-lg border p-2 transition-colors ${
              selected
                ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                : "hover:bg-muted/60"
            }`}
            aria-pressed={selected}
            aria-label={meta.label}
          >
            <AvatarGlyph kind={kind} size={36} />
            <span className="text-[10px] font-medium">{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}