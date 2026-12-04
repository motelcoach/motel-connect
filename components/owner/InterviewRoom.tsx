"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Lock, X } from "lucide-react";
import {
  getInterviewChapterUrl,
  getManagerInterviewPlayback,
} from "@/app/actions/owner-interview";
import type { InterviewPlayback } from "@/lib/types";
import { cn } from "@/lib/utils";

type InterviewRoomProps = {
  managerId: string;
  onClose: () => void;
  onRequestUnlock: () => void;
  unlockPending: boolean;
};

export function InterviewRoom({
  managerId,
  onClose,
  onRequestUnlock,
  unlockPending,
}: InterviewRoomProps) {
  const [playback, setPlayback] = useState<InterviewPlayback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chapter, setChapter] = useState(0);
  const [chapterUrl, setChapterUrl] = useState<string | null | undefined>(
    undefined,
  );

  useEffect(() => {
    let cancelled = false;
    void getManagerInterviewPlayback(managerId).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPlayback(result.data);
      setChapter(0);
    });
    return () => {
      cancelled = true;
    };
  }, [managerId]);

  useEffect(() => {
    setChapterUrl(undefined);
  }, [managerId, chapter]);

  useEffect(() => {
    const item = playback?.chapters[chapter];
    if (!playback || playback.locked || !item?.recorded) return;

    let cancelled = false;
    void getInterviewChapterUrl(managerId, chapter).then((result) => {
      if (cancelled) return;
      setChapterUrl(result.ok ? result.data.videoUrl : null);
    });

    return () => {
      cancelled = true;
    };
  }, [playback, managerId, chapter]);

  const current = playback?.chapters[chapter];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center">
      <div className="max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
              Interview screening room
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium text-slate-900">
              {playback?.managerName ?? "Interview"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 hover:bg-emerald-50 hover:text-slate-900"
            aria-label="Close interview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? <p className="mt-6 text-base text-red-600">{error}</p> : null}
        {!playback && !error ? (
          <p className="mt-6 inline-flex items-center gap-2 text-base text-slate-600">
            <LoaderCircle className="h-5 w-5 animate-spin" />
            Opening the interview
          </p>
        ) : null}

        {playback && playback.chapters.length === 0 ? (
          <p className="mt-6 text-lg text-slate-600">
            No recorded chapters yet.
          </p>
        ) : null}

        {playback && current ? (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {playback.chapters.map((item, index) => (
                <button
                  key={`${item.chapter}-${item.category}`}
                  type="button"
                  onClick={() => setChapter(index)}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-semibold",
                    index === chapter
                      ? "bg-emerald-800 text-white"
                      : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                  )}
                >
                  Chapter {item.chapter}
                </button>
              ))}
            </div>
            <p className="mt-5 text-sm font-semibold uppercase tracking-wide text-emerald-800">
              {current.category}
            </p>
            <p className="mt-2 text-lg text-slate-800">{current.question}</p>
            {playback.locked ? (
              <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/40 px-5 py-8 text-center">
                <p className="inline-flex items-center gap-2 text-base font-semibold text-slate-800">
                  <Lock className="h-4 w-4" />
                  Intro video stays private
                </p>
                <p className="mt-2 text-base text-slate-600">
                  A private manager&apos;s recording opens after they approve
                  your request.
                </p>
                {unlockPending ? (
                  <p className="mt-4 text-base font-semibold text-emerald-800">
                    Unlock Pending
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={onRequestUnlock}
                    className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Ask to watch their intro video
                  </button>
                )}
              </div>
            ) : chapterUrl ? (
              <video
                key={chapterUrl}
                controls
                playsInline
                preload="metadata"
                className="mt-4 w-full rounded-xl bg-slate-900"
                src={chapterUrl}
              />
            ) : current.recorded && chapterUrl === undefined ? null : (
              <p className="mt-4 text-base text-slate-600">
                This recording could not be opened.
              </p>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
