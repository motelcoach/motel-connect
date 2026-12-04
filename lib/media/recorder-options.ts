export type RecorderMode = "webcam" | "screen";

const MIME_TYPES = [
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm",
] as const;

function preferredMimeType() {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
    return "";
  }

  return MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export function getPreferredRecorderConfig(
  mode: RecorderMode,
): MediaRecorderOptions {
  const mimeType = preferredMimeType();

  return {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: mode === "screen" ? 600_000 : 750_000,
    audioBitsPerSecond: 64_000,
  };
}

export function getWebcamStream() {
  return navigator.mediaDevices.getUserMedia({
    audio: true,
    video: {
      width: { ideal: 1280, max: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 24, max: 24 },
    },
  });
}

export function getScreenCheckStream() {
  return navigator.mediaDevices.getDisplayMedia({
    audio: true,
    video: {
      width: { max: 1920 },
      height: { max: 1080 },
      frameRate: { ideal: 15, max: 15 },
    },
  });
}
