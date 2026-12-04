"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle } from "lucide-react";
import { saveManagerSkills, submitPmsTest } from "@/app/actions/manager-next-steps";
import { AuditProofCard } from "@/components/manager/AuditProofCard";
import { CrisisVideoCard } from "@/components/manager/CrisisVideoCard";
import {
  COMPUTER_SKILLS,
  MARKETING_SKILLS,
  PMS_OPTIONS,
  MANAGER_CHANNEL_OPTIONS,
} from "@/lib/recruitment";
import type { ManagerPmsTest, ManagerTrustState } from "@/lib/types";
import { ManagerShell } from "@/components/manager/ManagerShell";
import { cn } from "@/lib/utils";

const SYSTEMS = PMS_OPTIONS.filter((item) => item !== "Other");

const QUESTIONS = [
  {
    id: "walk_in",
    prompt: "A guest arrives without a booking. What do you do first?",
    options: [
      { value: "create_reservation", label: "Create a walk-in reservation" },
      { value: "ignore_rate", label: "Skip rate checks and assign any room" },
      { value: "cash_only", label: "Take cash and skip the booking system" },
    ],
  },
  {
    id: "folio_split",
    prompt: "A company pays room only, guest pays extras. Best action?",
    options: [
      { value: "split_charges", label: "Split charges across folios" },
      { value: "one_folio", label: "Put everything on one folio" },
      { value: "delete_extras", label: "Delete the extras" },
    ],
  },
  {
    id: "ota_block",
    prompt: "Room needs maintenance for 2 nights. Correct workflow?",
    options: [
      {
        value: "block_and_sync",
        label: "Block the room and verify OTA/channel sync",
      },
      { value: "paper_note", label: "Leave a sticky note for night staff" },
      { value: "overbook", label: "Leave it sellable online" },
    ],
  },
  {
    id: "night_audit",
    prompt: "End of day process that proves independence?",
    options: [
      { value: "run_end_of_day", label: "Run night audit / end-of-day" },
      { value: "wait_owner", label: "Wait for the owner to close the day" },
      { value: "skip_reports", label: "Skip reports if busy" },
    ],
  },
];

type PmsTestingPanelProps = {
  email: string;
  initialTests: ManagerPmsTest[];
  knownSystems: string[];
  knownChannels: string[];
  knownComputer: string[];
  knownMarketing: string[];
  approvedSoftware?: string[];
  trust: ManagerTrustState;
};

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
          const on = selected.some(
            (value) => value.toLowerCase() === item.toLowerCase(),
          );
          return (
            <button
              key={item}
              type="button"
              onClick={() => onToggle(item)}
              className={cn(
                "rounded-full px-4 py-2 text-base font-semibold",
                on
                  ? "bg-emerald-800 text-white"
                  : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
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

export function PmsTestingPanel({
  email,
  initialTests,
  knownSystems,
  knownChannels,
  knownComputer,
  knownMarketing,
  approvedSoftware = [],
  trust,
}: PmsTestingPanelProps) {
  const router = useRouter();
  const [tests, setTests] = useState(initialTests);
  const [system, setSystem] = useState(knownSystems[0] ?? SYSTEMS[0]);
  const [pmsKnown, setPmsKnown] = useState(knownSystems);
  const [channels, setChannels] = useState(knownChannels);
  const [computer, setComputer] = useState(knownComputer);
  const [marketing, setMarketing] = useState(knownMarketing);
  const [skillError, setSkillError] = useState<string | null>(null);
  const [skillNote, setSkillNote] = useState<string | null>(null);
  const [savingSkills, startSkillSave] = useTransition();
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
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ManagerPmsTest | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setError(null);

    if (QUESTIONS.some((question) => !answers[question.id])) {
      setError("Answer every question before submitting.");
      return;
    }

    startTransition(async () => {
      const result = await submitPmsTest({
        manager_email: email,
        system,
        answers,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setLastResult(result.data);
      setTests((current) => [result.data, ...current]);
      router.refresh();
    });
  }

  function saveSkills() {
    setSkillError(null);
    setSkillNote(null);
    startSkillSave(async () => {
      const result = await saveManagerSkills({
        pmsSystems: pmsKnown,
        channels,
        computer,
        marketing,
      });
      if (!result.ok) {
        setSkillError(result.error);
        return;
      }
      setSkillNote("Skills saved.");
      router.refresh();
    });
  }

  return (
    <ManagerShell title="Skills">
      <div className="space-y-6">
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <h1 className="font-serif text-4xl font-medium text-slate-900">Skills</h1>
        <p className="mt-3 text-lg text-slate-600">
          Tick the property management systems, channel managers, computer
          tools, and marketing work you can handle on a motel desk.
        </p>
        <div className="mt-8 space-y-5">
          <SkillPills
            label="Property management system"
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
            label="Marketing"
            options={[...MARKETING_SKILLS]}
            selected={marketing}
            onToggle={(item) => toggle(marketing, item, setMarketing)}
          />
          {skillError ? <p className="text-base text-red-600">{skillError}</p> : null}
          {skillNote ? (
            <p className="text-base font-semibold text-emerald-800">{skillNote}</p>
          ) : null}
          <button
            type="button"
            onClick={saveSkills}
            disabled={savingSkills}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {savingSkills ? (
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
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <h2 className="font-serif text-3xl font-medium text-slate-900">
          Property management system check
        </h2>
        <p className="mt-3 text-lg text-slate-600">
          A short check on the property management system motels actually use.
          Passing this, with your profile and one confirmed reference, is what
          makes you Verified.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
            <p className="mb-3 text-base font-semibold text-slate-800">
              Property management system
            </p>
            <div className="flex flex-wrap gap-2">
              {SYSTEMS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSystem(item)}
                  className={cn(
                    "rounded-full px-4 py-2 text-base font-semibold",
                    system === item
                      ? "bg-emerald-800 text-white"
                      : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {QUESTIONS.map((question) => (
            <fieldset key={question.id} className="space-y-3">
              <legend className="text-lg font-semibold text-slate-900">
                {question.prompt}
              </legend>
              {question.options.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3",
                    answers[question.id] === option.value
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-emerald-100 bg-white",
                  )}
                >
                  <input
                    type="radio"
                    name={question.id}
                    value={option.value}
                    checked={answers[question.id] === option.value}
                    onChange={() =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: option.value,
                      }))
                    }
                    className="mt-1 accent-emerald-600"
                  />
                  <span className="text-base text-slate-800">{option.label}</span>
                </label>
              ))}
            </fieldset>
          ))}

          {error ? <p className="text-base text-red-600">{error}</p> : null}

          {lastResult ? (
            <p
              className={cn(
                "rounded-xl px-4 py-3 text-base font-semibold",
                lastResult.status === "passed"
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-red-50 text-red-700",
              )}
            >
              Score: {lastResult.score}% · {lastResult.status.toUpperCase()} on{" "}
              {lastResult.system}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {isPending ? (
              <>
                Scoring
                <LoaderCircle className="h-5 w-5 animate-spin" />
              </>
            ) : (
              <>
                Submit check
                <Check className="h-5 w-5" />
              </>
            )}
          </button>
        </form>

        <div className="mt-10 border-t border-emerald-100 pt-6">
          <h2 className="text-xl font-semibold text-slate-900">Past attempts</h2>
          <ul className="mt-4 space-y-3">
            {tests.length === 0 ? (
              <li className="text-base text-slate-600">No tests yet.</li>
            ) : (
              tests.map((test) => (
                <li
                  key={test.id}
                  className="rounded-xl border border-emerald-100 px-4 py-3 text-base text-slate-700"
                >
                  {test.system} · {test.score}% · {test.status}
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
      <CrisisVideoCard alreadySaved={Boolean(trust.crisisVideoPath)} />
      <AuditProofCard
        paygDocPath={trust.paygDocPath}
        acicPoliceDocPath={trust.acicPoliceDocPath}
        stripeIdentityStatus={trust.stripeIdentityStatus}
      />
      </div>
    </ManagerShell>
  );
}
