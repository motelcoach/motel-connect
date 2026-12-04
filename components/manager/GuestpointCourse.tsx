"use client";

import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { enrolGuestpoint } from "@/app/actions/guestpoint";
import { GuestPointBadge } from "@/components/shared/GuestPointBadge";
import { ManagerShell } from "@/components/manager/ManagerShell";
import { GUESTPOINT_LESSONS } from "@/lib/capability-tests";

export function GuestpointCourse({ enrolled }: { enrolled: boolean }) {
  const [done, setDone] = useState(enrolled);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function enrol() {
    setError(null);
    startTransition(async () => {
      const result = await enrolGuestpoint();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.data.mode === "checkout" && result.data.url) {
        window.location.href = result.data.url;
        return;
      }
      setDone(true);
    });
  }

  return (
    <ManagerShell title="Tests & Courses">
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <div className="flex flex-wrap gap-2">
          <GuestPointBadge />
        </div>
        <h1 className="mt-4 font-serif text-4xl font-medium text-slate-900">
          GuestPoint, for the motel desk
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          A short briefing in the booking system most Australian motels run.
          Finish it once. The GuestPoint badge stays on your profile, where
          owners can see it before they call.
        </p>

        <ol className="mt-8 space-y-4">
          {GUESTPOINT_LESSONS.map((lesson, index) => (
            <li
              id={lesson.id}
              key={lesson.id}
              className="scroll-mt-6 rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-4"
            >
              <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
                {index + 1}
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {lesson.title}
              </p>
              <p className="mt-1 text-base text-slate-600">{lesson.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-8 border-t border-emerald-100 pt-6">
          {done ? (
            <p className="text-lg font-semibold text-emerald-800">
              The GuestPoint badge is on your profile.
            </p>
          ) : (
            <>
              <p className="text-lg text-slate-800">
                $49 AUD. One payment. The badge is yours to keep.
              </p>
              {error ? <p className="mt-3 text-base text-red-600">{error}</p> : null}
              <button
                type="button"
                disabled={isPending}
                onClick={enrol}
                className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {isPending ? (
                  <>
                    Starting
                    <LoaderCircle className="h-5 w-5 animate-spin" />
                  </>
                ) : (
                  "Enrol for $49 AUD"
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </ManagerShell>
  );
}
