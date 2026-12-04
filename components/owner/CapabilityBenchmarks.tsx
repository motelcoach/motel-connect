import { capabilityShortLabel } from "@/lib/capability-tests";
import type { CapabilityBenchmark } from "@/lib/types";

export function CapabilityBenchmarks({ items }: { items: CapabilityBenchmark[] }) {
  if (items.length === 0) return null;

  return (
    <div className="mt-5">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
        Capability benchmarks (vs. other managers)
      </p>
      <ul className="mt-3 space-y-3">
        {items.map((item) => {
          const name = capabilityShortLabel(item.slug, item.title);
          return (
            <li key={item.slug}>
              {item.displayMode === "index" && item.relativeIndex !== null ? (
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-base font-semibold text-slate-900">
                      {name}: {item.relativeIndex} / 100
                    </p>
                    <span className="rounded-full bg-emerald-800 px-3 py-1 text-sm font-semibold text-white">
                      {item.relativeIndex} / 100
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-100">
                    <div
                      className="h-full rounded-full bg-emerald-800"
                      style={{ width: `${Math.min(100, Math.max(0, item.relativeIndex))}%` }}
                    />
                  </div>
                </div>
              ) : null}
              {item.displayMode === "knowledgeable" ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-base font-semibold text-slate-900">{name}</p>
                  <span className="inline-flex items-center rounded-full bg-emerald-800 px-3 py-1 text-sm font-semibold text-amber-100">
                    Knowledgeable
                  </span>
                </div>
              ) : null}
              {item.displayMode === "benchmarking" ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-base font-semibold text-slate-900">{name}</p>
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-100">
                    Completed
                  </span>
                </div>
              ) : null}
              {item.displayMode === "not_taken" ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-base text-slate-500">{name}</p>
                  <span className="text-sm text-slate-400">Not taken yet</span>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
