"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Video } from "lucide-react";
import { revealCrisisPrompt, saveCrisisRecording } from "@/app/actions/trust";
import {
  getPreferredRecorderConfig,
  getWebcamStream,
} from "@/lib/media/recorder-options";
import { uploadPrivateFile } from "@/lib/private-upload";
import type { CrisisPrompt } from "@/lib/types";

type CrisisVideoCardProps = {
  alreadySaved: boolean;
};

type Phase =
  | "idle"
  | "preparing"
  | "recording"
  | "uploading"
  | "needs_upload"
  | "saved";

export function CrisisVideoCard({ alreadySaved }: CrisisVideoCardProps) {
  const [phase, setPhase] = useState<Phase>(alreadySaved ? "saved" : "idle");
  const [prompt, setPrompt] = useState<CrisisPrompt | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [error, setError] = useState<string | null>(null);
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const startingRef = useRef(false);

  useEffect(() => {
    if (phase !== "preparing") return;
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(
      () => setSecondsLeft((current) => current - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft]);

  useEffect(() => {
    if (phase !== "preparing" || secondsLeft > 0 || startingRef.current) return;
    startingRef.current = true;
    void beginRecording();
  }, [phase, secondsLeft]);

  async function reveal() {
    if (phase !== "idle") return;
    setError(null);
    const result = await revealCrisisPrompt();
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPrompt(result.data);
    setSecondsLeft(15);
    setPhase("preparing");
  }

  async function beginRecording() {
    if (!prompt) {
      startingRef.current = false;
      setPhase("idle");
      return;
    }

    try {
      const stream = await getWebcamStream();
      if (previewRef.current) {
        previewRef.current.srcObject = stream;
        await previewRef.current.play();
      }

      const recorder = new MediaRecorder(
        stream,
        getPreferredRecorderConfig("webcam"),
      );
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (previewRef.current) previewRef.current.srcObject = null;
        const blob = new Blob(chunks, {
          type: recorder.mimeType || "video/webm",
        });
        setPendingBlob(blob);
        void uploadTake(blob, prompt.id);
      };

      setPhase("recording");
      setSecondsLeft(45);
      recorder.start();
      const started = Date.now();
      const ticker = window.setInterval(() => {
        const remaining = Math.max(0, 45 - Math.floor((Date.now() - started) / 1000));
        setSecondsLeft(remaining);
      }, 250);
      window.setTimeout(() => {
        window.clearInterval(ticker);
        if (recorder.state === "recording") recorder.stop();
      }, 45000);
    } catch (recordError) {
      console.error(recordError);
      startingRef.current = false;
      setPhase("idle");
      setError("Allow the camera and microphone to record this single take.");
    }
  }

  async function uploadTake(blob: Blob, promptId: string) {
    setPhase("uploading");
    setError(null);
    try {
      const extension = blob.type.includes("mp4") ? "mp4" : "webm";
      const path = await uploadPrivateFile(
        "crisis-videos",
        blob,
        `crisis-${promptId}-${Date.now()}.${extension}`,
      );
      const saved = await saveCrisisRecording({ promptId, path });
      if (!saved.ok) {
        setError(saved.error);
        setPhase("needs_upload");
        return;
      }
      setPendingBlob(null);
      setPhase("saved");
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The recording could not be uploaded.",
      );
      setPhase("needs_upload");
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
      <h2 className="font-serif text-3xl font-medium text-slate-900">
        Optional: a late-night guest problem
      </h2>
      <p className="mt-3 text-lg text-slate-600">
        Optional. One guest problem, 15 seconds to prepare, then a single
        45-second take. You can be Verified without this video.
      </p>

      {phase === "saved" ? (
        <p className="mt-6 rounded-xl bg-emerald-100 px-4 py-3 text-base font-semibold text-emerald-900">
          Guest-problem video saved.
        </p>
      ) : null}

      {phase === "idle" && !alreadySaved ? (
        <button
          type="button"
          onClick={() => void reveal()}
          className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
        >
          Show the guest problem
          <Video className="h-5 w-5" />
        </button>
      ) : null}

      {prompt && phase !== "saved" ? (
        <div className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-4">
          <p className="text-lg font-semibold text-slate-900">{prompt.title}</p>
          <p className="mt-2 text-base text-slate-700">{prompt.scenario}</p>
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
        </div>
      ) : null}

      <video
        ref={previewRef}
        muted
        playsInline
        className={
          phase === "recording"
            ? "mt-4 w-full rounded-xl border border-emerald-100 bg-slate-900"
            : "hidden"
        }
      />

      {phase === "uploading" ? (
        <p className="mt-4 inline-flex items-center gap-2 text-base font-semibold text-emerald-800">
          Uploading the take
          <LoaderCircle className="h-5 w-5 animate-spin" />
        </p>
      ) : null}

      {error ? <p className="mt-4 text-base text-red-600">{error}</p> : null}

      {pendingBlob && phase === "needs_upload" ? (
        <button
          type="button"
          onClick={() => prompt && void uploadTake(pendingBlob, prompt.id)}
          className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50"
        >
          Upload this take
        </button>
      ) : null}
    </div>
  );
}
