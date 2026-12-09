import { CoachAvatar } from "../icons/CoachAvatar";

interface CoachCardProps {
  message: string;
  label?: string;
}

export function CoachCard({ message, label }: CoachCardProps) {
  return (
    <div className="flex items-start gap-3.5">
      <div className="pt-1">
        <CoachAvatar size={52} />
      </div>

      <div className="relative flex-1 rounded-2xl rounded-tl-sm bg-surface-elevated border border-border-subtle px-4 py-3 text-sm text-ink-primary leading-relaxed">
        {/* Speech bubble pointer */}
        <span
          aria-hidden="true"
          className="absolute -left-2 top-3.5 w-3.5 h-3.5 rotate-45 bg-surface-elevated border-l border-b border-border-subtle"
        />
        <div className="relative z-10">
          {label && (
            <div className="text-xs font-semibold text-accent mb-1">{label}</div>
          )}
          <p className="text-[13.5px] text-ink-primary leading-relaxed">{message}</p>
        </div>
      </div>
    </div>
  );
}
