import Link from "next/link";
import { ArrowRight, Award, ClipboardCheck } from "lucide-react";
import type { CapabilityCard } from "@/app/actions/capability-tests";
import { AuditProofCard } from "@/components/manager/AuditProofCard";
import { GuestPointBadge } from "@/components/shared/GuestPointBadge";
import { GUESTPOINT_LESSONS, capabilityBySlug } from "@/lib/capability-tests";
import type { ManagerTrustState } from "@/lib/types";
import { ManagerShell } from "@/components/manager/ManagerShell";

function minutesLabel(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export function TestsAndCourses({
  cards,
  guestpointEnrolled,
  trust,
  notice,
}: {
  cards: CapabilityCard[];
  guestpointEnrolled: boolean;
  trust: ManagerTrustState;
  notice: string | null;
}) {
  return (
    <ManagerShell title="Tests & Courses">
      <div className="space-y-6">
        <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <h1 className="font-serif text-4xl font-medium text-slate-900">
            Tests &amp; Courses
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Complete these tests to show your knowledge of Motel Management.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-800 text-amber-100">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <h2 className="font-serif text-3xl font-medium text-slate-900">
              Capability tests
            </h2>
          </div>
          {notice ? <p className="mt-4 text-base text-amber-800">{notice}</p> : null}
          <ul className="mt-6 space-y-4">
            {cards.map((card) => {
              const study = capabilityBySlug(card.slug);
              const href = `/motel-manager/tests-and-courses/${card.slug}`;
              return (
                <li
                  key={card.slug}
                  className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-5"
                >
                  <p className="text-xl font-semibold text-slate-900">{card.title}</p>
                  <p className="mt-1 text-base text-slate-600">{card.description}</p>
                  <p className="mt-3 text-sm font-semibold text-emerald-800">
                    {card.questionCount > 0
                      ? `${card.questionCount} questions`
                      : study
                        ? `${study.targetQuestions} questions`
                        : "Questions"}{" "}
                    · {minutesLabel(card.timeLimitSeconds)} · Timed single attempt
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={href}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      {card.status === "completed"
                        ? "Completed"
                        : card.status === "in_progress"
                          ? "Continue test"
                          : "Open test"}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href={`${href}#study`}
                      className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200"
                    >
                      Study notes
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-800 text-amber-100">
              <Award className="h-5 w-5" />
            </span>
            <h2 className="font-serif text-3xl font-medium text-slate-900">
              Courses &amp; credentials
            </h2>
          </div>
          <div className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50/30 p-5">
            <div className="flex flex-wrap gap-2">
              <GuestPointBadge />
              <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">
                $49 AUD
              </span>
            </div>
            <p className="mt-3 text-xl font-semibold text-slate-900">
              GuestPoint Front-Desk Essentials
            </p>
            <p className="mt-1 text-base text-slate-600">
              A short desk briefing. The badge stays on your profile for owners
              to see.
            </p>
            <Link
              href="/motel-manager/tests-and-courses/guestpoint-course"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {guestpointEnrolled ? "Badge on your profile" : "Open the course"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <ul className="mt-4 space-y-2">
              {GUESTPOINT_LESSONS.map((lesson) => (
                <li key={lesson.id}>
                  <Link
                    href={`/motel-manager/tests-and-courses/guestpoint-course#${lesson.id}`}
                    className="text-base font-semibold text-emerald-800 hover:text-emerald-900"
                  >
                    {lesson.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <AuditProofCard
          paygDocPath={trust.paygDocPath}
          acicPoliceDocPath={trust.acicPoliceDocPath}
          stripeIdentityStatus={trust.stripeIdentityStatus}
        />
      </div>
    </ManagerShell>
  );
}
