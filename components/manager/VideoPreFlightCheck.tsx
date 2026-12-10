"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, LoaderCircle } from "lucide-react";

type DeviceIds = {
  videoId: string;
  audioId: string;
};

type VideoPreFlightCheckProps = {
  onReady: (stream: MediaStream, deviceIds: DeviceIds) => void;
  onSwitchToPhone?: () => void;
};

type Status = "idle" | "requesting" | "ready" | "error";

type Failure = "denied" | "missing" | "busy" | "unknown";

type BrowserKind =
  | "ios-safari"
  | "android-chrome"
  | "desktop-edge"
  | "desktop-chrome"
  | "desktop-safari"
  | "desktop";

const UNBLOCK_STEPS: Record<BrowserKind, { label: string; steps: string[] }> = {
  "ios-safari": {
    label: "Safari on iPhone or iPad",
    steps: [
      "Tap the aA button on the left of the address bar.",
      "Tap Website Settings, then Camera and Microphone.",
      "Set both to Allow, then tap Try Again.",
    ],
  },
  "android-chrome": {
    label: "Chrome on Android",
    steps: [
      "Tap the lock icon on the left of the address bar.",
      "Tap Permissions, then Camera and Microphone.",
      "Set both to Allow, then tap Try Again.",
    ],
  },
  "desktop-chrome": {
    label: "Chrome on this computer",
    steps: [
      "Click the camera or lock icon in the address bar.",
      "Set Camera and Microphone to Allow.",
      "Click Try Again.",
    ],
  },
  "desktop-edge": {
    label: "Edge on this computer",
    steps: [
      "Click the camera or lock icon in the address bar.",
      "Set Camera and Microphone to Allow.",
      "Click Try Again.",
    ],
  },
  "desktop-safari": {
    label: "Safari on this computer",
    steps: [
      "Click Safari in the menu bar, then Settings for This Website.",
      "Set Camera and Microphone to Allow.",
      "Click Try Again.",
    ],
  },
  desktop: {
    label: "This browser",
    steps: [
      "Click the lock or camera icon in the address bar.",
      "Set Camera and Microphone to Allow.",
      "Click Try Again.",
    ],
  },
};

function browserKind(): BrowserKind {
  const ua = navigator.userAgent;
  const iOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (iOS) return "ios-safari";
  if (/Android/i.test(ua)) return "android-chrome";
  if (/Edg\//.test(ua)) return "desktop-edge";
  if (/Chrome\//.test(ua)) return "desktop-chrome";
  if (/Safari\//.test(ua)) return "desktop-safari";
  return "desktop";
}

function failureKind(error: unknown): Failure {
  const name = error instanceof DOMException || error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") return "denied";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "missing";
  if (name === "NotReadableError") return "busy";
  return "unknown";
}

function tracksLive(stream: MediaStream | null) {
  const video = stream?.getVideoTracks()[0];
  const audio = stream?.getAudioTracks()[0];
  return Boolean(
    video &&
      audio &&
      video.readyState === "live" &&
      audio.readyState === "live" &&
      video.enabled &&
      audio.enabled,
  );
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

async function openDevices(videoId: string, audioId: string) {
  const exact = {
    video: { deviceId: { exact: videoId } },
    audio: { deviceId: { exact: audioId } },
  } satisfies MediaStreamConstraints;

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: exact.audio,
      video: {
        ...exact.video,
        width: { ideal: 1280, max: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 24, max: 24 },
      },
    });
  } catch {
    return navigator.mediaDevices.getUserMedia(exact);
  }
}

export function VideoPreFlightCheck({
  onReady,
  onSwitchToPhone,
}: VideoPreFlightCheckProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handedOffRef = useRef(false);
  const meterRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      void audioContextRef.current?.close();
      if (!handedOffRef.current) stopStream(streamRef.current);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (status !== "ready" || !stream) {
      video.srcObject = null;
      return;
    }
    video.srcObject = stream;
    void video.play().catch(() => undefined);
  }, [status, stream]);

  useEffect(() => {
    if (status !== "ready" || !stream) return;
    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return;

    const context = new AudioContext();
    audioContextRef.current = context;
    const source = context.createMediaStreamSource(new MediaStream([audioTrack]));
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let smoothed = 0;

    const tick = () => {
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (let index = 0; index < samples.length; index += 1) {
        const sample = (samples[index] - 128) / 128;
        sum += sample * sample;
      }
      const rms = Math.sqrt(sum / samples.length);
      smoothed = smoothed * 0.65 + Math.min(1, rms * 3.2) * 0.35;
      const level = Math.round(smoothed * 100);
      if (barRef.current) barRef.current.style.width = `${level}%`;
      if (meterRef.current) meterRef.current.setAttribute("aria-valuenow", String(level));
      frameRef.current = requestAnimationFrame(tick);
    };

    void context.resume().then(() => {
      frameRef.current = requestAnimationFrame(tick);
    });

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      source.disconnect();
      void context.close();
      if (audioContextRef.current === context) audioContextRef.current = null;
    };
  }, [status, stream]);

  function adoptStream(next: MediaStream) {
    stopStream(streamRef.current);
    streamRef.current = next;
    setStream(next);
  }

  async function testDevices() {
    if (status === "requesting" || !navigator.mediaDevices?.getUserMedia) {
      if (!navigator.mediaDevices?.getUserMedia) {
        setFailure("missing");
        setStatus("error");
      }
      return;
    }

    setStatus("requesting");
    setFailure(null);
    setSwitchError(null);

    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCameras(devices.filter((device) => device.kind === "videoinput" && device.deviceId));
      setMics(devices.filter((device) => device.kind === "audioinput" && device.deviceId));
      adoptStream(next);
      setStatus("ready");
    } catch (error) {
      setFailure(failureKind(error));
      setStatus("error");
    }
  }

  async function switchDevice(kind: "video" | "audio", deviceId: string) {
    const current = streamRef.current;
    if (!current || !deviceId) return;
    const videoId =
      kind === "video" ? deviceId : (current.getVideoTracks()[0]?.getSettings().deviceId ?? "");
    const audioId =
      kind === "audio" ? deviceId : (current.getAudioTracks()[0]?.getSettings().deviceId ?? "");
    if (!videoId || !audioId) return;

    setSwitchError(null);
    try {
      const next = await openDevices(videoId, audioId);
      adoptStream(next);
    } catch (error) {
      const kindName = failureKind(error);
      if (kindName === "denied" || kindName === "missing") {
        stopStream(streamRef.current);
        streamRef.current = null;
        setStream(null);
        setFailure(kindName);
        setStatus("error");
        return;
      }
      setSwitchError(
        kindName === "busy"
          ? "That camera is in use by another app. Close it, then try this device again."
          : "That camera or microphone could not be started.",
      );
    }
  }

  function startIntro() {
    const current = streamRef.current;
    if (!current || handedOffRef.current || !tracksLive(current)) return;
    handedOffRef.current = true;
    onReady(current, {
      videoId: current.getVideoTracks()[0]?.getSettings().deviceId ?? "",
      audioId: current.getAudioTracks()[0]?.getSettings().deviceId ?? "",
    });
  }

  const videoId = stream?.getVideoTracks()[0]?.getSettings().deviceId ?? "";
  const audioId = stream?.getAudioTracks()[0]?.getSettings().deviceId ?? "";
  const canStart = status === "ready" && tracksLive(stream);
  const unblock = UNBLOCK_STEPS[typeof navigator === "undefined" ? "desktop" : browserKind()];

  return (
    <div className="space-y-4">
      {status === "idle" ? (
        <div>
          <p className="text-lg text-slate-600">
            Record a short video to showcase and introduce yourself to verified
            motel owners. Before we start let&apos;s do a quick check on your
            camera and audio to make sure you shine.
          </p>
          <button
            type="button"
            onClick={() => void testDevices()}
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
          >
            Test Camera & Mic
          </button>
          <FallbackLine onSwitchToPhone={onSwitchToPhone} />
        </div>
      ) : null}

      {status === "requesting" ? (
        <div aria-live="polite" className="flex flex-col items-start gap-2">
          <ArrowUp className="h-6 w-6 text-emerald-800" aria-hidden="true" />
          <p className="inline-flex items-center gap-2 text-lg text-slate-700">
            <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
            Click <strong>Allow</strong> in your browser popup to continue.
          </p>
        </div>
      ) : null}

      {status === "ready" && stream ? (
        <div>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            aria-label="Camera preview"
            className="aspect-video w-full -scale-x-100 rounded-xl border border-emerald-100 bg-slate-900 object-cover"
          />
          <div
            ref={meterRef}
            role="meter"
            aria-label="Microphone level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={0}
            className="mt-4 h-3 overflow-hidden rounded-full bg-emerald-50"
          >
            <div ref={barRef} className="h-full w-0 rounded-full bg-emerald-600" />
          </div>
          <p className="mt-2 text-base text-slate-600">
            Say &quot;testing 1-2-3&quot;—if the bar moves, your mic works.
          </p>

          {cameras.length > 0 || mics.length > 0 ? (
            <div className="mt-4">
              <button
                type="button"
                aria-expanded={devicesOpen}
                aria-controls="camera-mic-switcher"
                onClick={() => setDevicesOpen((open) => !open)}
                className="text-sm font-semibold text-emerald-800 underline-offset-2 hover:underline"
              >
                Change camera or mic
              </button>
              {devicesOpen ? (
                <div id="camera-mic-switcher" className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-700">
                      Camera
                    </span>
                    <select
                      aria-label="Camera"
                      value={videoId}
                      onChange={(event) => void switchDevice("video", event.target.value)}
                      className="min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-3 text-base outline-none focus:border-emerald-400"
                    >
                      {cameras.map((device, index) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Camera ${index + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-700">
                      Microphone
                    </span>
                    <select
                      aria-label="Microphone"
                      value={audioId}
                      onChange={(event) => void switchDevice("audio", event.target.value)}
                      className="min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-3 text-base outline-none focus:border-emerald-400"
                    >
                      {mics.map((device, index) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Microphone ${index + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : null}
            </div>
          ) : null}

          {switchError ? (
            <p role="alert" className="mt-3 text-base text-red-600">
              {switchError}
            </p>
          ) : null}

          <button
            type="button"
            onClick={startIntro}
            disabled={!canStart}
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            Start Intro Video
          </button>
        </div>
      ) : null}

      {status === "error" ? (
        <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-4">
          {failure === "denied" ? (
            <>
              <p className="text-base font-semibold text-slate-900">
                The camera and microphone are blocked in {unblock.label}.
              </p>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-base text-slate-700">
                {unblock.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </>
          ) : null}
          {failure === "missing" ? (
            <p className="text-base font-semibold text-slate-900">
              No camera or microphone was found on this computer.
            </p>
          ) : null}
          {failure === "busy" ? (
            <p className="text-base text-slate-800">
              Another app, such as Zoom or Teams, may be using the camera. Close
              that app, then try again.
            </p>
          ) : null}
          {failure === "unknown" ? (
            <p className="text-base text-slate-800">
              The camera and microphone could not be started.
            </p>
          ) : null}

          {failure === "missing" ? (
            <div className="mt-4">
              <FallbackButtons onSwitchToPhone={onSwitchToPhone} />
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void testDevices()}
                className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
              >
                Try Again
              </button>
              <FallbackLine onSwitchToPhone={onSwitchToPhone} />
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function FallbackLine({ onSwitchToPhone }: { onSwitchToPhone?: () => void }) {
  if (!onSwitchToPhone) return null;
  return (
    <p className="mt-4 text-base text-slate-600">
      No webcam on this computer?{" "}
      <button
        type="button"
        onClick={onSwitchToPhone}
        className="font-semibold text-emerald-800 underline underline-offset-2"
      >
        Switch to your phone
      </button>
      .
    </p>
  );
}

function FallbackButtons({ onSwitchToPhone }: { onSwitchToPhone?: () => void }) {
  if (!onSwitchToPhone) return null;
  return (
    <button
      type="button"
      onClick={onSwitchToPhone}
      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
    >
      Switch to your phone
    </button>
  );
}
