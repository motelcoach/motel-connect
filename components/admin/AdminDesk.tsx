"use client";

import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import {
  saveCrisisPrompt,
  saveInterviewQuestion,
  setManagerAuditFlag,
  setOwnerKybStatus,
} from "@/app/actions/admin";
import { decideBookingSoftware } from "@/app/actions/booking-software";
import { CapabilityQuestionEditor } from "@/components/admin/CapabilityQuestionEditor";
import { ConciergeRoleForm } from "@/components/admin/ConciergeRoleForm";
import type {
  AdminKybItem,
  AdminManagerItem,
  AdminPreview,
  AdminPrompt,
  AdminQuestion,
  AdminQueues,
} from "@/lib/admin-types";
import { cn } from "@/lib/utils";

type Tab = "kyb" | "managers" | "software" | "create" | "questions" | "tests";

const fieldClass =
  "min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-base outline-none focus:border-emerald-400";

function PreviewFrame({ preview }: { preview: AdminPreview }) {
  const path = preview.url.split("?")[0]?.toLowerCase() ?? "";
  if (path.endsWith(".mp4") || path.endsWith(".webm")) {
    return (
      <video
        controls
        playsInline
        src={preview.url}
        className="mt-3 w-full rounded-xl bg-slate-900"
      />
    );
  }
  if (/\.(png|jpe?g|webp|gif)$/.test(path)) {
    return (
      <img
        src={preview.url}
        alt={preview.label}
        className="mt-3 max-h-80 w-full rounded-xl border border-emerald-100 object-contain"
      />
    );
  }
  return (
    <iframe
      title={preview.label}
      src={preview.url}
      className="mt-3 h-80 w-full rounded-xl border border-emerald-100"
    />
  );
}

function FlagButton({
  on,
  label,
  pending,
  onClick,
}: {
  on: boolean;
  label: string;
  pending: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={pending}
      onClick={onClick}
      className={cn(
        "rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60",
        on
          ? "bg-emerald-800 text-white"
          : "bg-white text-emerald-900 ring-1 ring-emerald-200",
      )}
    >
      {label}: {on ? "On" : "Off"}
    </button>
  );
}

export function AdminDesk({ queues }: { queues: AdminQueues }) {
  const [tab, setTab] = useState<Tab>("kyb");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const tabs = [
    { id: "kyb" as const, label: `Owner KYB (${queues.kyb.length})` },
    { id: "managers" as const, label: `Manager audit (${queues.managers.length})` },
    { id: "software" as const, label: `Booking software (${queues.software.length})` },
    { id: "create" as const, label: "Create role" },
    { id: "questions" as const, label: "Questions" },
    { id: "tests" as const, label: "Tests & Questions" },
  ];

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold",
              tab === item.id
                ? "bg-emerald-800 text-white"
                : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {error ? <p className="mt-4 text-base text-red-600">{error}</p> : null}

      {tab === "tests" ? <CapabilityQuestionEditor /> : null}

      {tab === "kyb" ? (
        <ul className="mt-6 space-y-4">
          {queues.kyb.length === 0 ? (
            <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
              No owner KYB reviews are waiting.
            </li>
          ) : (
            queues.kyb.map((owner) => (
              <KybCard
                key={owner.id}
                owner={owner}
                pending={pending}
                onError={setError}
                startTransition={startTransition}
              />
            ))
          )}
        </ul>
      ) : null}

      {tab === "managers" ? (
        <ul className="mt-6 space-y-4">
          {queues.managers.length === 0 ? (
            <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
              No manager documents or interviews are waiting.
            </li>
          ) : (
            queues.managers.map((manager) => (
              <ManagerCard
                key={manager.id}
                manager={manager}
                pending={pending}
                onError={setError}
                startTransition={startTransition}
              />
            ))
          )}
        </ul>
      ) : null}

      {tab === "software" ? (
        <ul className="mt-6 space-y-4">
          {queues.software.length === 0 ? (
            <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
              No booking software is waiting for approval.
            </li>
          ) : (
            queues.software.map((request) => (
              <li
                key={request.id}
                className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-5"
              >
                <h2 className="font-serif text-2xl font-medium text-slate-900">
                  {request.name}
                </h2>
                <p className="mt-1 text-base text-slate-600">
                  Requested by {request.requesterEmail}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      setError(null);
                      startTransition(async () => {
                        const result = await decideBookingSoftware({
                          id: request.id,
                          status: "approved",
                        });
                        if (!result.ok) setError(result.error);
                      });
                    }}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      setError(null);
                      startTransition(async () => {
                        const result = await decideBookingSoftware({
                          id: request.id,
                          status: "declined",
                        });
                        if (!result.ok) setError(result.error);
                      });
                    }}
                    className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200 disabled:opacity-60"
                  >
                    Decline
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      ) : null}

      {tab === "create" ? <ConciergeRoleForm /> : null}

      {tab === "questions" ? (
        <QuestionBank
          questions={queues.questions}
          prompts={queues.prompts}
          promptActiveReady={queues.promptActiveReady}
          pending={pending}
          onError={setError}
          startTransition={startTransition}
        />
      ) : null}
    </div>
  );
}

function KybCard({
  owner,
  pending,
  onError,
  startTransition,
}: {
  owner: AdminKybItem;
  pending: boolean;
  onError: (message: string | null) => void;
  startTransition: (callback: () => void) => void;
}) {
  function update(status: "verified" | "unverified") {
    onError(null);
    startTransition(async () => {
      const result = await setOwnerKybStatus({ ownerId: owner.id, status });
      if (!result.ok) onError(result.error);
    });
  }

  return (
    <li className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-medium text-slate-900">
            {owner.motelName}
          </h2>
          <p className="mt-1 text-base text-slate-700">
            {owner.fullName} · {owner.email}
          </p>
          <p className="mt-1 text-base text-slate-700">
            ABN {owner.abn || "not set"}
            {owner.suburb ? ` · ${owner.suburb}` : ""}
            {owner.state ? ` ${owner.state}` : ""}
            {owner.roomCount !== null ? ` · ${owner.roomCount} rooms` : ""}
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-900">
          KYB {owner.kybStatus}
        </span>
      </div>
      {owner.rates ? (
        <div className="mt-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
            {owner.rates.label}
          </p>
          <PreviewFrame preview={owner.rates} />
        </div>
      ) : (
        <p className="mt-4 text-base text-slate-600">No rates notice uploaded.</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => update("verified")}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          Verify KYB
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => update("unverified")}
          className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200 disabled:opacity-60"
        >
          Reset to Unverified
        </button>
      </div>
    </li>
  );
}

function ManagerCard({
  manager,
  pending,
  onError,
  startTransition,
}: {
  manager: AdminManagerItem;
  pending: boolean;
  onError: (message: string | null) => void;
  startTransition: (callback: () => void) => void;
}) {
  function toggle(
    field: AdminManagerItem["paygVerified"] extends boolean
      ? "payg_verified" | "acic_police_verified" | "vevo_verified" | "insurance_bondable"
      : never,
    value: boolean,
  ) {
    onError(null);
    startTransition(async () => {
      const result = await setManagerAuditFlag({
        managerId: manager.id,
        field,
        value: !value,
      });
      if (!result.ok) onError(result.error);
    });
  }

  return (
    <li className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-5">
      <h2 className="font-serif text-2xl font-medium text-slate-900">
        {manager.fullName}
      </h2>
      <p className="mt-1 text-base text-slate-700">
        {manager.email} · {manager.location}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <FlagButton
          on={manager.paygVerified}
          label="PAYG"
          pending={pending}
          onClick={() => toggle("payg_verified", manager.paygVerified)}
        />
        <FlagButton
          on={manager.acicVerified}
          label="ACIC"
          pending={pending}
          onClick={() => toggle("acic_police_verified", manager.acicVerified)}
        />
        <FlagButton
          on={manager.vevoVerified}
          label="VEVO"
          pending={pending}
          onClick={() => toggle("vevo_verified", manager.vevoVerified)}
        />
        <FlagButton
          on={manager.bondable}
          label="Bondable"
          pending={pending}
          onClick={() => toggle("insurance_bondable", manager.bondable)}
        />
      </div>
      {manager.previews.map((preview) => (
        <div key={preview.url} className="mt-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
            {preview.label}
          </p>
          <PreviewFrame preview={preview} />
        </div>
      ))}
    </li>
  );
}

function QuestionBank({
  questions,
  prompts,
  promptActiveReady,
  pending,
  onError,
  startTransition,
}: {
  questions: AdminQuestion[];
  prompts: AdminPrompt[];
  promptActiveReady: boolean;
  pending: boolean;
  onError: (message: string | null) => void;
  startTransition: (callback: () => void) => void;
}) {
  return (
    <div className="mt-6 space-y-8">
      {!promptActiveReady ? (
        <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-base text-slate-700">
          Run 011_crisis_prompt_active.sql to turn crisis scenarios on and off.
        </p>
      ) : null}
      <section>
        <h2 className="font-serif text-2xl font-medium text-slate-900">
          Interview questions
        </h2>
        <ul className="mt-4 space-y-4">
          {questions.map((question) => (
            <QuestionEditor
              key={question.id}
              question={question}
              pending={pending}
              onError={onError}
              startTransition={startTransition}
            />
          ))}
        </ul>
      </section>
      <section>
        <h2 className="font-serif text-2xl font-medium text-slate-900">
          Crisis scenarios
        </h2>
        <ul className="mt-4 space-y-4">
          {prompts.map((prompt) => (
            <PromptEditor
              key={prompt.id}
              prompt={prompt}
              pending={pending}
              onError={onError}
              startTransition={startTransition}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}

function QuestionEditor({
  question,
  pending,
  onError,
  startTransition,
}: {
  question: AdminQuestion;
  pending: boolean;
  onError: (message: string | null) => void;
  startTransition: (callback: () => void) => void;
}) {
  const [category, setCategory] = useState(question.category);
  const [text, setText] = useState(question.question);
  const [prep, setPrep] = useState(String(question.prepSeconds));
  const [max, setMax] = useState(String(question.maxAnswerSeconds));
  const [active, setActive] = useState(question.active);

  return (
    <li className="rounded-xl border border-emerald-100 p-5">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
        {question.track} · {question.sortOrder}
      </p>
      <label className="mt-3 block">
        <span className="mb-2 block text-sm font-semibold text-slate-800">Category</span>
        <input value={category} onChange={(event) => setCategory(event.target.value)} className={fieldClass} />
      </label>
      <label className="mt-3 block">
        <span className="mb-2 block text-sm font-semibold text-slate-800">Question</span>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={4}
          className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-base outline-none focus:border-emerald-400"
        />
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="mb-2 block text-sm font-semibold text-slate-800">Prep seconds</span>
          <input value={prep} onChange={(event) => setPrep(event.target.value)} className={fieldClass} />
        </label>
        <label>
          <span className="mb-2 block text-sm font-semibold text-slate-800">Answer seconds</span>
          <input value={max} onChange={(event) => setMax(event.target.value)} className={fieldClass} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FlagButton
          on={active}
          label="Active"
          pending={pending}
          onClick={() => setActive((current) => !current)}
        />
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            onError(null);
            startTransition(async () => {
              const result = await saveInterviewQuestion({
                id: question.id,
                category,
                question: text,
                prepSeconds: Number(prep),
                maxAnswerSeconds: Number(max),
                active,
              });
              if (!result.ok) onError(result.error);
            });
          }}
          className="rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          Save question
        </button>
      </div>
    </li>
  );
}

function PromptEditor({
  prompt,
  pending,
  onError,
  startTransition,
}: {
  prompt: AdminPrompt;
  pending: boolean;
  onError: (message: string | null) => void;
  startTransition: (callback: () => void) => void;
}) {
  const [title, setTitle] = useState(prompt.title);
  const [scenario, setScenario] = useState(prompt.scenario);
  const [active, setActive] = useState(prompt.active);

  return (
    <li className="rounded-xl border border-emerald-100 p-5">
      <label className="block">
        <span className="mb-2 block text-sm font-semibold text-slate-800">Title</span>
        <input value={title} onChange={(event) => setTitle(event.target.value)} className={fieldClass} />
      </label>
      <label className="mt-3 block">
        <span className="mb-2 block text-sm font-semibold text-slate-800">Scenario</span>
        <textarea
          value={scenario}
          onChange={(event) => setScenario(event.target.value)}
          rows={4}
          className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-base outline-none focus:border-emerald-400"
        />
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FlagButton
          on={active}
          label="Active"
          pending={pending}
          onClick={() => setActive((current) => !current)}
        />
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            onError(null);
            startTransition(async () => {
              const result = await saveCrisisPrompt({
                id: prompt.id,
                title,
                scenario,
                active,
              });
              if (!result.ok) onError(result.error);
            });
          }}
          className="rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          Save scenario
        </button>
      </div>
    </li>
  );
}
