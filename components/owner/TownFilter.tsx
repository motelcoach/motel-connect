"use client";

import { useEffect, useMemo, useState } from "react";
import { suggestTowns } from "@/lib/au-towns";

export function TownFilter({
  value,
  onChange,
  extraPlaces,
}: {
  value: string;
  onChange: (town: string) => void;
  extraPlaces: string[];
}) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(value);
  }, [value]);
  const suggestions = useMemo(
    () => (open ? suggestTowns(query, extraPlaces) : []),
    [extraPlaces, open, query],
  );

  function choose(name: string) {
    setQuery(name);
    onChange(name);
    setOpen(false);
  }

  return (
    <fieldset>
      <legend className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
        Town
      </legend>
      <div className="relative mt-2">
        <input
          value={query}
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            setOpen(true);
            if (!next.trim()) onChange("");
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setOpen(false), 120);
          }}
          placeholder="Brisbane"
          aria-label="Town"
          className="min-h-11 w-full rounded-xl border border-emerald-100 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-400"
        />
        {value ? (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose("")}
            className="absolute top-1/2 right-2 -translate-y-1/2 px-2 text-xs font-semibold text-emerald-800"
          >
            Clear
          </button>
        ) : null}
        {suggestions.length > 0 ? (
          <ul className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-emerald-100 bg-white py-1 shadow-[0_12px_40px_-15px_rgba(6,44,30,0.18)]">
            {suggestions.map((town) => (
              <li key={town.label}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(town.name)}
                  className="block w-full px-3 py-2 text-left text-sm text-slate-800 hover:bg-emerald-50"
                >
                  {town.label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </fieldset>
  );
}
