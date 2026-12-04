import { BadgeCheck, CircleDashed } from "lucide-react";
import type { VettingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type VettingBadgeProps = {
  status: VettingStatus;
  className?: string;
};

export function VettingBadge({ status, className }: VettingBadgeProps) {
  const vetted = status === "vetted";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
        vetted
          ? "bg-emerald-800 text-amber-100"
          : "bg-amber-50 text-amber-900 ring-1 ring-amber-200",
        className,
      )}
    >
      {vetted ? (
        <BadgeCheck className="h-4 w-4 text-amber-300" />
      ) : (
        <CircleDashed className="h-4 w-4" />
      )}
      {vetted ? "Verified" : "New profile"}
    </span>
  );
}
