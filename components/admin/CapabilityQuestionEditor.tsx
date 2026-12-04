"use client";

import { useEffect, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import {
  deleteCapabilityQuestion,
  listCapabilityAdmin,
  reorderCapabilityQuestions,
  resetCapabilityAttempt,
  saveCapabilityQuestion,
  saveCapabilityTimeLimit,
  type CapabilityAdminQuestion,
  type CapabilityAdminTest,
} from "@/app/actions/capability-tests";

const fieldClass =
  "min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-base outline-none focus:border-emerald-400";

const emptyDraft = {
  questionText: "",
  options: ["", "", "", ""],
  correctOptionIndex: 0,
};

export function CapabilityQuestionEditor() {
  const [tests, setTests] = useState<CapabilityAdminTest[]>([]);
  const [testId, setTestId] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(15);
  const [draft, setDraft] = useState(emptyDraft);
  const [editing, setEditing] = useState<string | null>(null);
  const [resetEmail, setResetEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selected = tests.find((test) => test.id === testId) ?? tests[0] ?? null;

  function load() {
    startTransition(async () => {
      const result = await listCapabilityAdmin();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setTests(result.data);
      setTestId((current) => current ?? result.data[0]?.id ?? null);
      const first = result.data[0];
      if (first) setMinutes(Math.round(first.timeLimitSeconds / 60));
    });
  }

  useEffect(() => {
    load();
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function choose(test: CapabilityAdminTest) {
    setTestId(test.id);
    setMinutes(Math.round(test.timeLimitSeconds / 60));
    setEditing(null);
    setDraft(emptyDraft);
    setError(null);
    setNote(null);
  }

  function edit(question: CapabilityAdminQuestion) {
    setEditing(question.id);
    setDraft({
      questionText: question.questionText,
      options: [...question.options, "", "", "", ""].slice(0, 4),
      correctOptionIndex: question.correctOptionIndex,
    });
  }

  function saveTime() {
    if (!selected) return;
    setError(null);
    setNote(null);
    startTransition(async () => {
      const result = await saveCapabilityTimeLimit(selected.id, minutes * 60);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNote("Time limit saved.");
      load();
    });
  }

  function saveQuestion() {
    if (!selected) return;
    setError(null);
    setNote(null);
    startTransition(async () => {
      const result = await saveCapabilityQuestion({
        id: editing ?? undefined,
        testId: selected.id,
        questionText: draft.questionText,
        options: draft.options,
        correctOptionIndex: draft.correctOptionIndex,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNote(editing ? "Question saved." : "Question added.");
      setEditing(null);
      setDraft(emptyDraft);
      load();
    });
  }

  function move(questionId: string, direction: -1 | 1) {
    if (!selected) return;
    const ids = selected.questions.map((question) => question.id);
    const index = ids.indexOf(questionId);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= ids.length) return;
    const reordered = [...ids];
    const [item] = reordered.splice(index, 1);
    reordered.splice(next, 0, item);
    setError(null);
    startTransition(async () => {
      const result = await reorderCapabilityQuestions(selected.id, reordered);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      load();
    });
  }

  function remove(questionId: string) {
    setError(null);
    startTransition(async () => {
      const result = await deleteCapabilityQuestion(questionId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (editing === questionId) {
        setEditing(null);
        setDraft(emptyDraft);
      }
      load();
    });
  }

  function resetAttempt() {
    if (!selected) return;
    setError(null);
    setNote(null);
    startTransition(async () => {
      const result = await resetCapabilityAttempt(selected.id, resetEmail);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNote("That attempt was reset. They can sit the test once more.");
      setResetEmail("");
    });
  }

  if (!selected && pending) {
    return (
      <p className="mt-6 inline-flex items-center gap-2 text-base text-slate-600">
        <LoaderCircle className="h-5 w-5 animate-spin" />
        Opening tests
      </p>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap gap-2">
        {tests.map((test) => (
          <button
            key={test.id}
            type="button"
            onClick={() => choose(test)}
            className={
              test.id === selected?.id
                ? "rounded-full bg-emerald-800 px-4 py-2 text-sm font-semibold text-white"
                : "rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900"
            }
          >
            {test.title}
          </button>
        ))}
      </div>
      {error ? <p className="text-base text-red-600">{error}</p> : null}
      {note ? <p className="text-base font-semibold text-emerald-800">{note}</p> : null}
      {!selected ? (
        <p className="text-base text-slate-600">
          Tests appear here after migration 020_capability_tests.sql is in place.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-base font-semibold text-slate-800">
              Time limit (minutes)
              <input
                type="number"
                min={1}
                max={120}
                value={minutes}
                onChange={(event) => setMinutes(Number(event.target.value))}
                className={`${fieldClass} mt-2 max-w-[10rem]`}
              />
            </label>
            <button
              type="button"
              onClick={saveTime}
              disabled={pending}
              className="inline-flex min-h-12 items-center rounded-xl bg-emerald-800 px-4 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              Save time
            </button>
          </div>

          <ul className="space-y-3">
            {selected.questions.map((question, index) => (
              <li
                key={question.id}
                className="rounded-xl border border-emerald-100 px-4 py-3"
              >
                <p className="text-base font-semibold text-slate-900">
                  {index + 1}. {question.questionText}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Correct: {question.options[question.correctOptionIndex] ?? "Not set"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => edit(question)}
                    className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={pending || index === 0}
                    onClick={() => move(question.id, -1)}
                    className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200 disabled:opacity-60"
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    disabled={pending || index === selected.questions.length - 1}
                    onClick={() => move(question.id, 1)}
                    className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200 disabled:opacity-60"
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => remove(question.id)}
                    className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-red-700 ring-1 ring-emerald-200 disabled:opacity-60"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-4">
            <p className="text-base font-semibold text-slate-900">
              {editing ? "Edit question" : "Add a question"}
            </p>
            <textarea
              value={draft.questionText}
              onChange={(event) =>
                setDraft((current) => ({ ...current, questionText: event.target.value }))
              }
              rows={3}
              placeholder="Question"
              className={`${fieldClass} mt-3`}
            />
            <div className="mt-3 space-y-2">
              {draft.options.map((option, optionIndex) => (
                <label key={optionIndex} className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="correct-option"
                    checked={draft.correctOptionIndex === optionIndex}
                    onChange={() =>
                      setDraft((current) => ({
                        ...current,
                        correctOptionIndex: optionIndex,
                      }))
                    }
                    className="accent-emerald-600"
                  />
                  <input
                    value={option}
                    onChange={(event) =>
                      setDraft((current) => {
                        const options = [...current.options];
                        options[optionIndex] = event.target.value;
                        return { ...current, options };
                      })
                    }
                    placeholder={`Answer ${optionIndex + 1}`}
                    className={fieldClass}
                  />
                </label>
              ))}
            </div>
            <p className="mt-2 text-sm text-slate-500">
              The filled dot is the correct answer. Managers never see which one it is.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={saveQuestion}
                disabled={pending}
                className="inline-flex min-h-12 items-center rounded-xl bg-emerald-800 px-4 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {editing ? "Save question" : "Add question"}
              </button>
              {editing ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setDraft(emptyDraft);
                  }}
                  className="inline-flex min-h-12 items-center rounded-xl border border-emerald-200 px-4 text-base font-semibold text-emerald-900"
                >
                  Cancel edit
                </button>
              ) : null}
            </div>
          </div>

          <div className="border-t border-emerald-100 pt-4">
            <p className="text-base font-semibold text-slate-900">Reset one attempt</p>
            <p className="mt-1 text-base text-slate-600">
              Each manager sits a test once. Resetting lets that person start again.
            </p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <input
                value={resetEmail}
                onChange={(event) => setResetEmail(event.target.value)}
                placeholder="Manager email"
                className={fieldClass}
              />
              <button
                type="button"
                onClick={resetAttempt}
                disabled={pending}
                className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl border border-emerald-200 px-4 text-base font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
              >
                Reset attempt
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
