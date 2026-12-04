import Link from "next/link";
import { ArrowRight, ClipboardCheck, Shuffle, Users, Video } from "lucide-react";
import type { ManagerProgress } from "@/lib/types";
import { ManagerShell } from "@/components/manager/ManagerShell";
import { ShareProfileLink } from "@/components/manager/ShareProfileLink";
import { FirstRoleBadge } from "@/components/shared/FirstRoleBadge";
import { VettingBadge } from "@/components/shared/VettingBadge";

type ManagerHubProps = {
  progress: ManagerProgress;
  shareSlug?: string | null;
  isPublic?: boolean;
};

export function ManagerHub({
  progress,
  shareSlug = null,
  isPublic = false,
}: ManagerHubProps) {
  const cards = [
    {
      title: "References",
      body: "Request former owner references to strengthen your profile.",
      href: "/motel-manager/references",
      icon: Users,
      status:
        progress.confirmedReferences > 0
          ? `${progress.confirmedReferences} confirmed`
          : progress.referencesCount > 0
            ? `${progress.referencesCount} pending`
            : "Not started",
    },
    {
      title: "Tests & Courses",
      body: "Complete these tests to show your knowledge of Motel Management.",
      href: "/motel-manager/tests-and-courses",
      icon: ClipboardCheck,
      status: [
        progress.capabilityTestsCompleted > 0
          ? `${progress.capabilityTestsCompleted} of 5 tests completed`
          : "Tests not started",
        progress.paygUploaded ? "Payslip added" : null,
        progress.acicUploaded ? "Police check added" : null,
      ]
        .filter((item): item is string => Boolean(item))
        .join(" · "),
    },
    {
      title: "Short intro video",
      body: "Introduce yourself and your motel experience in up to 3 minutes. An optional guest-problem clip is on the same page.",
      href: "/motel-manager/interview",
      icon: Video,
      status: [
        progress.interviewResponseCount > 0
          ? "Intro video started"
          : "Not recorded",
        progress.crisisVideoComplete ? "Guest-problem video saved" : null,
      ]
        .filter((item): item is string => Boolean(item))
        .join(" · "),
    },
    {
      title: "Locations and roles",
      body: "Set your preferred locations and roles, and review owner requests.",
      href: "/motel-manager/matching",
      icon: Shuffle,
      status: [
        progress.matchingStatus === "paused"
          ? "I'm Employed"
          : progress.matchingStatus === "ready" ||
              progress.matchingStatus === "matched"
            ? "I'm Looking for Work"
            : "Not started",
        progress.pendingUnmaskRequests > 0
          ? `${progress.pendingUnmaskRequests} pending unlock request${progress.pendingUnmaskRequests === 1 ? "" : "s"}`
          : "No unlock requests",
      ].join(" · "),
    },
  ];

  return (
    <ManagerShell title="Your steps">
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <div className="flex flex-wrap gap-2">
          <VettingBadge status={progress.vettingStatus} />
          {progress.firstRole ? <FirstRoleBadge /> : null}
        </div>
        <h1 className="mt-4 font-display text-4xl font-semibold text-slate-900">
          Your next steps
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          Fill out your profile to showcase your experience and unique
          capabilities to Motel Owners.
        </p>

        <div className="mt-8 grid gap-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-5 transition-colors hover:bg-emerald-50"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-amber-100">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xl font-semibold text-slate-900">
                        {card.title}
                      </p>
                      <p className="mt-1 text-base text-slate-600">{card.body}</p>
                      <p className="mt-3 text-sm font-semibold text-emerald-800">
                        Status: {card.status}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-emerald-700" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
      {shareSlug ? (
        <ShareProfileLink shareSlug={shareSlug} isPublic={isPublic} />
      ) : null}
    </ManagerShell>
  );
}
