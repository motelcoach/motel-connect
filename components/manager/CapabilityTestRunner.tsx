"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, LoaderCircle } from "lucide-react";
import {
  startCapabilityTest,
  submitCapabilityTest,
  type CapabilitySession,
} from "@/app/actions/capability-tests";
import { ManagerShell } from "@/components/manager/ManagerShell";
import { capabilityBySlug } from "@/lib/capability-tests";
import { cn } from "@/lib/utils";

function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

function remainingSeconds(startedAt: string, limitSeconds: number) {
  const end = new Date(startedAt).getTime() + limitSeconds * 1000;
  return Math.max(0, Math.ceil((end - Date.now()) / 1000));
}

export function CapabilityTestRunner({ initial }: { initial: CapabilitySession }) {
  const catalog = capabilityBySlug(initial.slug);
  const [session, setSession] = useState(initial);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(() =>
    initial.startedAt
      ? remainingSeconds(initial.startedAt, initial.timeLimitSeconds)
      : initial.timeLimitSeconds,
  );
  const [pending, startTransition] = useTransition();
  const submitted = useRef(false);

  const active = session.status === "in_progress" && session.questions.length > 0;
  const question = session.questions[index];
  const minutes = Math.max(1, Math.round(session.timeLimitSeconds / 60));

  function finish(currentAnswers: Record<string, number>) {
    if (submitted.current || session.status === "completed") return;
    submitted.current = true;
    setError(null);
    startTransition(async () => {
      const result = await submitCapabilityTest(session.slug, currentAnswers);
      if (!result.ok) {
        submitted.current = false;
        setError(result.error);
        return;
      }
      setSession((current) => ({
        ...current,
        status: "completed",
        questions: [],
        startedAt: null,
      }));
    });
  }

  useEffect(() => {
    if (!active || !session.startedAt) return;
    const tick = () => {
      const next = remainingSeconds(session.startedAt as string, session.timeLimitSeconds);
      setLeft(next);
      if (next <= 0) finish(answers);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
    // finish is stable enough for the countdown; answers are read on each tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, session.startedAt, session.timeLimitSeconds, answers]);

  function begin() {
    setError(null);
    startTransition(async () => {
      const result = await startCapabilityTest(session.slug);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSession(result.data);
      setIndex(0);
      if (result.data.status === "completed") submitted.current = true;
    });
  }

  return (
    <ManagerShell title="Tests & Courses">
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        {session.status === "completed" ? (
          <div>
            <h1 className="font-serif text-4xl font-medium text-slate-900">
              {session.title}
            </h1>
            <p className="mt-6 rounded-xl bg-emerald-100 px-4 py-3 text-lg font-semibold text-emerald-900">
              Completed ✓ — Added to your profile
            </p>
            <Link
              href="/motel-manager/tests-and-courses"
              className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
            >
              Back to Tests &amp; Courses
            </Link>
          </div>
        ) : null}

        {session.status === "not_started" ? (
          <div>
            <h1 className="font-serif text-4xl font-medium text-slate-900">
              {session.title}
            </h1>
            <p className="mt-3 text-lg text-slate-600">{session.description}</p>
            <p className="mt-4 text-base font-semibold text-emerald-800">
              {session.questionCount} questions · {minutes} minutes · Timed single
              attempt
            </p>
            <p className="mt-4 text-lg text-slate-700">
              There is no pass or fail mark — complete the questions calmly so we
              can match your strengths to the right motel.
            </p>
            {catalog ? (
              <div id="study" className="mt-8 scroll-mt-6">
                <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
                  Study notes
                </p>
                <ul className="mt-3 space-y-3">
                  {catalog.study.map((note) => (
                    <li
                      key={note}
                      className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-3 text-base text-slate-700"
                    >
                      {note}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {error ? <p className="mt-4 text-base text-red-600">{error}</p> : null}
            <button
              type="button"
              onClick={begin}
              disabled={pending || session.questionCount === 0}
              className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {pending ? (
                <>
                  Starting
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                </>
              ) : (
                "Start timed test"
              )}
            </button>
          </div>
        ) : null}

        {active && question ? (
          <div>
            <div className="sticky top-0 z-10 -mx-6 border-b border-emerald-100 bg-white px-6 py-3 sm:-mx-8 sm:px-8">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-semibold text-emerald-800">
                  Question {index + 1} of {session.questions.length}
                </p>
                <p className="rounded-full bg-emerald-800 px-3 py-1 text-sm font-semibold text-amber-100">
                  {formatClock(left)}
                </p>
              </div>
            </div>
            <h1 className="mt-6 font-serif text-3xl font-medium text-slate-900">
              {session.title}
            </h1>
            <fieldset className="mt-6">
              <legend className="text-lg font-semibold text-slate-900">
                {question.questionText}
              </legend>
              <div className="mt-4 space-y-3">
                {question.options.map((option, optionIndex) => {
                  const selected = answers[question.id] === optionIndex;
                  return (
                    <label
                      key={`${question.id}-${optionIndex}`}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3",
                        selected
                          ? "border-emerald-500 bg-emerald-50"
                          : "border-emerald-100 bg-white",
                      )}
                    >
                      <input
                        type="radio"
                        name={question.id}
                        checked={selected}
                        onChange={() =>
                          setAnswers((current) => ({
                            ...current,
                            [question.id]: optionIndex,
                          }))
                        }
                        className="mt-1 accent-emerald-600"
                      />
                      <span className="text-base text-slate-800">{option}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {error ? <p className="mt-4 text-base text-red-600">{error}</p> : null}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <button
                type="button"
                disabled={index === 0 || pending}
                onClick={() => setIndex((current) => Math.max(0, current - 1))}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
              >
                Back
              </button>
              {index < session.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setIndex((current) => current + 1)}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
                >
                  Next question
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => finish(answers)}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {pending ? (
                    <>
                      Submitting
                      <LoaderCircle className="h-5 w-5 animate-spin" />
                    </>
                  ) : (
                    <>
                      Submit test
                      <Check className="h-5 w-5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </ManagerShell>
  );
}
