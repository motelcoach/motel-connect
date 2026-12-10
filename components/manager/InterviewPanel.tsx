"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Video } from "lucide-react";
import { VideoPreFlightCheck } from "@/components/manager/VideoPreFlightCheck";
import { saveInterviewResponse } from "@/app/actions/interview";
import { FirstRoleBadge } from "@/components/shared/FirstRoleBadge";
import { ManagerShell } from "@/components/manager/ManagerShell";
import {
  getPreferredRecorderConfig,
  getWebcamStream,
} from "@/lib/media/recorder-options";
import { uploadPrivateFile } from "@/lib/private-upload";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { InterviewAnswer, InterviewPlan } from "@/lib/types";
import { cn } from "@/lib/utils";

type InterviewPanelProps = {
  plan: InterviewPlan;
};

type Phase =
  | "preflight"
  | "choose"
  | "preparing"
  | "ready"
  | "recording"
  | "review"
  | "uploading"
  | "saved";

type ReviewTake = {
  blob: Blob;
  url: string;
  seconds: number;
};

export function InterviewPanel({ plan }: InterviewPanelProps) {
  const router = useRouter();
  const [questions, setQuestions] = useState(plan.questions);
  const [chapter, setChapter] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>("preflight");
  const [phoneHandoffOpen, setPhoneHandoffOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(
    plan.questions[0]?.prep_seconds ?? 30,
  );
  const [review, setReview] = useState<ReviewTake | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const deviceIdsRef = useRef<{ videoId: string; audioId: string } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const tickerRef = useRef<number | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);

  const question = chapter === null ? undefined : questions[chapter];
  const locked =
    phase === "preparing" ||
    phase === "ready" ||
    phase === "recording" ||
    phase === "review" ||
    phase === "uploading";

  useEffect(() => {
    return () => {
      if (tickerRef.current) window.clearInterval(tickerRef.current);
      if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
      if (recorderRef.current && recorderRef.current.state === "recording") {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (phase !== "preparing" || secondsLeft <= 0) return;
    const timer = window.setTimeout(
      () => setSecondsLeft((current) => current - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft]);

  useEffect(() => {
    if (phase === "preparing" && secondsLeft <= 0) setPhase("ready");
  }, [phase, secondsLeft]);

  useEffect(() => {
    const saved = question?.response;
    if (phase !== "saved" || !saved) {
      setPlaybackUrl(null);
      return;
    }

    let cancelled = false;
    const supabase = createSupabaseBrowserClient();
    void supabase.storage
      .from("interview-videos")
      .createSignedUrl(saved.video_path, 1800)
      .then(({ data, error: signError }) => {
        if (cancelled) return;
        if (signError || !data?.signedUrl) {
          setError("The saved answer could not be played back.");
          return;
        }
        setPlaybackUrl(data.signedUrl);
      });

    return () => {
      cancelled = true;
    };
  }, [phase, question?.response]);

  useEffect(() => {
    const video = previewRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    if (
      phase !== "choose" &&
      phase !== "preparing" &&
      phase !== "ready" &&
      phase !== "recording"
    ) {
      return;
    }
    if (video.srcObject !== stream) video.srcObject = stream;
    void video.play().catch(() => undefined);
  }, [phase]);

  function clearTimers() {
    if (tickerRef.current) window.clearInterval(tickerRef.current);
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
    tickerRef.current = null;
    stopTimerRef.current = null;
  }

  function releasePreview() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (previewRef.current) previewRef.current.srcObject = null;
  }

  function selectChapter(index: number) {
    if (locked || index === chapter) return;
    if (review) URL.revokeObjectURL(review.url);
    releasePreview();
    setReview(null);
    setError(null);
    setPhoneHandoffOpen(false);
    setChapter(index);
    const next = questions[index];
    setPhase(next?.response ? "saved" : "preflight");
    setSecondsLeft(next?.prep_seconds ?? 30);
  }

  function handleReady(
    stream: MediaStream,
    deviceIds: { videoId: string; audioId: string },
  ) {
    if (!question || phase !== "preflight") return;
    streamRef.current = stream;
    deviceIdsRef.current = deviceIds;
    if (previewRef.current) {
      previewRef.current.srcObject = stream;
      void previewRef.current.play().catch(() => undefined);
    }
    setError(null);
    setPhoneHandoffOpen(false);
    setSecondsLeft(question.prep_seconds);
    setPhase("preparing");
  }

  function beginRetake() {
    if (!question?.response || question.response.retake_used || !question.allow_retake) {
      return;
    }
    setError(null);
    setPlaybackUrl(null);
    setPhoneHandoffOpen(false);
    setPhase("preflight");
  }

  async function startRecording() {
    if (!question || phase !== "ready") return;
    setError(null);

    try {
      let stream = streamRef.current;
      const videoLive = stream
        ?.getVideoTracks()
        .some((track) => track.readyState === "live");
      const audioLive = stream
        ?.getAudioTracks()
        .some((track) => track.readyState === "live");
      if (!stream || !videoLive || !audioLive) {
        const ids = deviceIdsRef.current;
        stream =
          ids?.videoId && ids.audioId
            ? await navigator.mediaDevices.getUserMedia({
                audio: { deviceId: { exact: ids.audioId } },
                video: {
                  deviceId: { exact: ids.videoId },
                  width: { ideal: 1280, max: 1280 },
                  height: { ideal: 720 },
                  frameRate: { ideal: 24, max: 24 },
                },
              })
            : await getWebcamStream();
        streamRef.current = stream;
      }
      if (previewRef.current) {
        previewRef.current.srcObject = stream;
        await previewRef.current.play();
      }

      const recorder = new MediaRecorder(
        stream,
        getPreferredRecorderConfig("webcam"),
      );
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      const maxSeconds = question.max_answer_seconds;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        clearTimers();
        releasePreview();
        const seconds = Math.min(
          maxSeconds,
          Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
        );
        const blob = new Blob(chunks, {
          type: recorder.mimeType || "video/webm",
        });
        setReview({ blob, url: URL.createObjectURL(blob), seconds });
        setPhase("review");
      };

      startedAtRef.current = Date.now();
      setSecondsLeft(maxSeconds);
      setPhase("recording");
      recorder.start();
      tickerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setSecondsLeft(Math.max(0, maxSeconds - elapsed));
      }, 250);
      stopTimerRef.current = window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, maxSeconds * 1000);
    } catch (recordError) {
      console.error(recordError);
      releasePreview();
      setPhase("preflight");
      setError("Allow the camera and microphone, then start recording.");
    }
  }

  function finishAnswer() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state === "recording") recorder.stop();
  }

  function keepSavedAnswer() {
    if (review) URL.revokeObjectURL(review.url);
    setReview(null);
    setError(null);
    setPhase("saved");
  }

  async function saveTake() {
    if (!question || !review || phase === "uploading") return;
    setPhase("uploading");
    setError(null);
    try {
      const extension = review.blob.type.includes("mp4") ? "mp4" : "webm";
      const path = await uploadPrivateFile(
        "interview-videos",
        review.blob,
        `interview-${question.id}-${Date.now()}.${extension}`,
      );
      const saved = await saveInterviewResponse({
        questionId: question.id,
        path,
        durationSeconds: review.seconds,
      });
      if (!saved.ok) {
        setError(saved.error);
        setPhase("review");
        return;
      }

      const answer = saved.data;
      const nextQuestions = questions.map((item, index) =>
        index === chapter ? { ...item, response: answer } : item,
      );
      setQuestions(nextQuestions);
      URL.revokeObjectURL(review.url);
      setReview(null);
      setPhase("saved");
      router.refresh();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The answer could not be uploaded.",
      );
      setPhase("review");
    }
  }

  const savedAnswer: InterviewAnswer | null = question?.response ?? null;
  const answeredCount = questions.filter((item) => item.response).length;

  return (
    <ManagerShell title="Intro video">
      <div className="space-y-6">
        <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <div className="flex flex-wrap gap-2">
            {plan.firstRole ? <FirstRoleBadge /> : null}
          </div>
          <h1 className="mt-4 font-serif text-4xl font-medium text-slate-900">
            Short intro video
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Question 1 is up to 3 minutes. Introduce yourself, talk through
            your experience as a motel manager, and the trait you think
            matters most. Then answer one guest problem. Owners watch this
            before they call. You can replace a saved answer once.
          </p>
          <p className="mt-3 text-sm font-semibold text-emerald-800">
            {answeredCount >= questions.length && questions.length > 0
              ? "Intro video complete"
              : `${answeredCount} of ${questions.length} recorded`}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {questions.map((item, index) => {
              const active = index === chapter;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={locked && !active}
                  onClick={() => selectChapter(index)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-base font-semibold",
                    active
                      ? "bg-emerald-800 text-white"
                      : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                    locked && !active && "opacity-60",
                  )}
                >
                  {item.response ? <Check className="h-4 w-4" /> : null}
                  Q{index + 1}
                </button>
              );
            })}
          </div>

          {question ? (
            <div className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-4">
              <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
                {question.category_label}
              </p>
              <p className="mt-2 text-lg font-semibold text-slate-900">
                {question.question_text}
              </p>

              {phase === "preparing" ? (
                <p className="mt-4 text-base font-semibold text-emerald-800">
                  Preparation {secondsLeft}s
                </p>
              ) : null}
              {phase === "recording" ? (
                <p className="mt-4 text-base font-semibold text-emerald-800">
                  Recording {secondsLeft}s
                </p>
              ) : null}
              {phase === "saved" && savedAnswer?.retake_used ? (
                <p className="mt-4 text-base text-slate-600">
                  This answer is saved. The one retake has been used.
                </p>
              ) : null}
            </div>
          ) : null}

          <video
            ref={previewRef}
            muted
            playsInline
            className={
              phase === "preparing" || phase === "ready" || phase === "recording"
                ? "mt-4 w-full -scale-x-100 rounded-xl border border-emerald-100 bg-slate-900"
                : "hidden"
            }
          />

          {phase === "review" && review ? (
            <video
              src={review.url}
              controls
              playsInline
              preload="metadata"
              className="mt-4 w-full rounded-xl border border-emerald-100 bg-slate-900"
            />
          ) : null}

          {phase === "saved" && playbackUrl ? (
            <video
              src={playbackUrl}
              controls
              playsInline
              preload="metadata"
              className="mt-4 w-full rounded-xl border border-emerald-100 bg-slate-900"
            />
          ) : null}

          {error ? (
            <p role="alert" className="mt-4 text-base text-red-600">
              {error}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-3">
            {phase === "preflight" && question ? (
              <div className="w-full">
                <VideoPreFlightCheck
                  key={question.id}
                  onReady={handleReady}
                  onSwitchToPhone={() => setPhoneHandoffOpen(true)}
                />
                {phoneHandoffOpen ? (
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="switch-phone-title"
                    className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-4"
                  >
                    <h3
                      id="switch-phone-title"
                      className="text-lg font-semibold text-slate-900"
                    >
                      Use your phone
                    </h3>
                    <p className="mt-2 text-base text-slate-700">
                      Open Motel Connect on your phone and sign in with this
                      same email. The intro video is under Short intro video.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPhoneHandoffOpen(false)}
                      className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 bg-white px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50"
                    >
                      Close
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {phase === "ready" ? (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
              >
                Start Recording Now
                <Video className="h-5 w-5" />
              </button>
            ) : null}

            {phase === "recording" ? (
              <button
                type="button"
                onClick={finishAnswer}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
              >
                Finish answer
              </button>
            ) : null}

            {phase === "review" ? (
              <button
                type="button"
                onClick={() => void saveTake()}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
              >
                Save this answer
              </button>
            ) : null}

            {phase === "review" && savedAnswer ? (
              <button
                type="button"
                onClick={keepSavedAnswer}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                Keep the saved answer
              </button>
            ) : null}

            {phase === "uploading" ? (
              <p className="inline-flex min-h-12 items-center gap-2 text-base font-semibold text-emerald-800">
                Saving this answer
                <LoaderCircle className="h-5 w-5 animate-spin" />
              </p>
            ) : null}

            {phase === "saved" &&
            savedAnswer &&
            !savedAnswer.retake_used &&
            question?.allow_retake ? (
              <button
                type="button"
                onClick={beginRetake}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                Retake once
              </button>
            ) : null}
          </div>
        </div>

        <CrisisVideoCard alreadySaved={plan.crisisVideoRecorded} />
      </div>
    </ManagerShell>
  );
}
