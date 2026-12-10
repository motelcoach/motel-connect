"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setManagerWorkStatus } from "@/app/actions/manager-next-steps";
import type { MatchingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const CHOICES = [
  { value: "paused", label: "Pause my Account" },
  { value: "ready", label: "I'm Looking for Work" },
] as const;

export function WorkStatusControl({
  initialStatus,
}: {
  initialStatus: MatchingStatus | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<MatchingStatus>(initialStatus ?? "paused");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const looking = status === "ready" || status === "matched";

  function choose(next: "ready" | "paused") {
    if (pending) return;
    if (next === "paused" && status === "paused") return;
    if (next === "ready" && looking) return;
    setError(null);
    startTransition(async () => {
      const result = await setManagerWorkStatus(next);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setStatus(result.data.status);
      router.refresh();
    });
  }

  return (
    <div className="mt-6 border-t border-emerald-950/10 pt-5">
      <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-700">
        Status
      </p>
      <div className="flex flex-wrap gap-2">
        {CHOICES.map((choice) => {
          const selected =
            choice.value === "paused" ? status === "paused" : looking;
          return (
            <button
              key={choice.value}
              type="button"
              disabled={pending}
              onClick={() => choose(choice.value)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-semibold disabled:opacity-60",
                selected
                  ? "border-emerald-800 bg-emerald-800 text-white"
                  : "border-emerald-950/10 bg-emerald-950/[0.04] text-emerald-950 hover:bg-emerald-50",
              )}
            >
              {choice.label}
            </button>
          );
        })}
      </div>
      {error ? <p className="mt-3 text-base text-red-600">{error}</p> : null}
    </div>
  );
}
