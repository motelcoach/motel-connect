"use client";

import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { saveManagerSkills } from "@/app/actions/manager-next-steps";
import {
  COMPUTER_SKILLS,
  MANAGER_CHANNEL_OPTIONS,
  MARKETING_SKILLS,
  PMS_OPTIONS,
} from "@/lib/recruitment";
import { cn } from "@/lib/utils";

function SkillPills({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (item: string) => void;
}) {
  return (
    <div>
      <p className="mb-3 text-base font-semibold text-slate-800">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((item) => {
          const on = selected.some((value) => value.toLowerCase() === item.toLowerCase());
          return (
            <button
              key={item}
              type="button"
              onClick={() => onToggle(item)}
              className={cn(
                "rounded-full border px-3 py-1 text-sm font-semibold",
                on
                  ? "border-emerald-800 bg-emerald-800 text-white"
                  : "border-emerald-950/10 bg-emerald-950/[0.04] text-emerald-950 hover:bg-emerald-50",
              )}
            >
              {item}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ManagerSkillsEditor({
  knownSystems,
  knownChannels,
  knownComputer,
  knownMarketing,
  approvedSoftware = [],
}: {
  knownSystems: string[];
  knownChannels: string[];
  knownComputer: string[];
  knownMarketing: string[];
  approvedSoftware?: string[];
}) {
  const [pmsKnown, setPmsKnown] = useState(knownSystems);
  const [channels, setChannels] = useState(knownChannels);
  const [computer, setComputer] = useState(knownComputer);
  const [marketing, setMarketing] = useState(knownMarketing);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const pmsChoices = [
    ...PMS_OPTIONS,
    ...approvedSoftware.filter(
      (item) => !PMS_OPTIONS.some((option) => option.toLowerCase() === item.toLowerCase()),
    ),
    ...knownSystems.filter(
      (item) =>
        !PMS_OPTIONS.some((option) => option.toLowerCase() === item.toLowerCase()) &&
        !approvedSoftware.some((option) => option.toLowerCase() === item.toLowerCase()),
    ),
  ];

  function toggle(list: string[], item: string, setList: (next: string[]) => void) {
    const on = list.some((value) => value.toLowerCase() === item.toLowerCase());
    setList(
      on
        ? list.filter((value) => value.toLowerCase() !== item.toLowerCase())
        : [...list, item],
    );
  }

  function save() {
    setError(null);
    setNote(null);
    startTransition(async () => {
      const result = await saveManagerSkills({
        pmsSystems: pmsKnown,
        channels,
        computer,
        marketing,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNote("Skills saved.");
    });
  }

  return (
    <div className="mt-8 border-t border-emerald-100 pt-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
        Skills
      </p>
      <p className="mt-2 text-base text-slate-600">
        Booking software is part of your profile. Tick the systems and desk
        skills you know. These are not a test.
      </p>
      <div className="mt-5 space-y-5">
        <SkillPills
          label="Booking software"
          options={pmsChoices}
          selected={pmsKnown}
          onToggle={(item) => toggle(pmsKnown, item, setPmsKnown)}
        />
        <SkillPills
          label="Channel manager"
          options={[...MANAGER_CHANNEL_OPTIONS]}
          selected={channels}
          onToggle={(item) => toggle(channels, item, setChannels)}
        />
        <SkillPills
          label="Computer"
          options={[...COMPUTER_SKILLS]}
          selected={computer}
          onToggle={(item) => toggle(computer, item, setComputer)}
        />
        <SkillPills
          label="Marketing tools"
          options={[...MARKETING_SKILLS]}
          selected={marketing}
          onToggle={(item) => toggle(marketing, item, setMarketing)}
        />
        {error ? <p className="text-base text-red-600">{error}</p> : null}
        {note ? <p className="text-base font-semibold text-emerald-800">{note}</p> : null}
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? (
            <>
              Saving
              <LoaderCircle className="h-5 w-5 animate-spin" />
            </>
          ) : (
            "Save skills"
          )}
        </button>
      </div>
    </div>
  );
}
