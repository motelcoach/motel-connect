"use client";

import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { saveManagerAvatar } from "@/app/actions/manager-profile";
import { uploadPrivateFile } from "@/lib/private-upload";

type ProfilePhotoFieldProps = {
  name: string;
  initialUrl?: string | null;
  onSaved?: (path: string) => void;
  lockup?: boolean;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "");
  return letters.join("") || "MC";
}

export function ProfilePhotoField({
  name,
  initialUrl = null,
  onSaved,
  lockup = false,
}: ProfilePhotoFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setError("Use a JPG, PNG, or WebP photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("That photo is over the 5 MB limit.");
      return;
    }

    setBusy(true);
    try {
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = await uploadPrivateFile(
        "profile-photos",
        file,
        `avatar-${Date.now()}.${extension}`,
      );
      const saved = await saveManagerAvatar(path);
      if (!saved.ok) {
        setError(saved.error);
        return;
      }
      setUrl(URL.createObjectURL(file));
      onSaved?.(path);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The photo could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={lockup ? "flex shrink-0 flex-col items-start gap-2" : "flex items-center gap-4"}>
      {url ? (
        <img
          src={url}
          alt={`${name} profile photo`}
          className="h-[76px] w-[76px] rounded-full object-cover ring-2 ring-emerald-900/10"
        />
      ) : (
        <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-emerald-800 font-serif text-2xl font-medium text-amber-100 ring-2 ring-emerald-900/10">
          {initials(name)}
        </span>
      )}
      <div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className={
            lockup
              ? "w-[76px] text-center text-xs font-semibold leading-tight text-emerald-800 hover:text-emerald-900 disabled:opacity-60"
              : "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-emerald-200 px-5 text-base font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
          }
        >
          {busy ? (
            <>
              Saving photo
              <LoaderCircle className="h-4 w-4 animate-spin" />
            </>
          ) : url ? (
            "Change photo"
          ) : (
            "Add a photo"
          )}
        </button>
        {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      </div>
    </div>
  );
}
