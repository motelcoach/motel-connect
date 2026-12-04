"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Link2 } from "lucide-react";
import { setManagerVisibility } from "@/app/actions/manager-profile";
import { managerShareUrl } from "@/lib/share-slug";

export function ShareProfileLink({
  shareSlug,
  isPublic,
  embedded = false,
}: {
  shareSlug: string;
  isPublic: boolean;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [isPublishing, startPublishing] = useTransition();
  const url = managerShareUrl(shareSlug);
  const fieldRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;

  async function copy() {
    setHint(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("clipboard unavailable");
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      const field = fieldRef.current;
      field?.focus();
      field?.select();
      setHint("Link selected — press Ctrl+C or Cmd+C to copy");
    }
  }

  return (
    <div
      className={
        embedded
          ? "border-t border-emerald-950/10 bg-emerald-950/[0.03] px-6 py-5 sm:px-8"
          : "mt-6 rounded-2xl border border-emerald-100 bg-white p-6 shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] sm:p-8"
      }
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
        Share your profile
      </p>
      <h2
        className={
          embedded
            ? "mt-2 font-serif text-2xl font-medium text-slate-900"
            : "mt-2 font-serif text-3xl font-medium text-slate-900"
        }
      >
        Share your Motel Management Resume
      </h2>
      <p className="mt-3 text-base text-slate-600">
        This link is your digital resume to show to a motel owner. Your
        contact and email stay private, and motel owners can access your
        contact details via Motel Connect once they are verified.
      </p>
      {isPublic ? null : (
        <div className="mt-3">
          <p className="text-base text-slate-700">
            This link still says you are not looking for work because the
            profile is Private. Show the resume when you are ready for owners
            to see it.
          </p>
          <button
            type="button"
            disabled={isPublishing}
            onClick={() => {
              setHint(null);
              startPublishing(async () => {
                const result = await setManagerVisibility("public");
                if (!result.ok) {
                  setHint(result.error);
                  return;
                }
                router.refresh();
              });
            }}
            className="mt-3 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {isPublishing ? "Saving" : "Show my resume on this link"}
          </button>
        </div>
      )}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <input
          ref={fieldRef}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Shareable profile link"
          className="min-h-12 w-full rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 text-base text-slate-800 outline-none"
        />
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-base font-semibold text-white hover:bg-emerald-700"
        >
          {copied ? (
            <>
              Copied ✓
              <Check className="h-5 w-5" />
            </>
          ) : (
            <>
              Copy link
              <Link2 className="h-5 w-5" />
            </>
          )}
        </button>
      </div>
      {hint ? <p className="mt-3 text-base text-slate-600">{hint}</p> : null}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <a
          href={facebookHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
        >
          Share on Facebook
        </a>
        <a
          href={`/manager/${shareSlug}`}
          className="inline-flex text-base font-semibold text-emerald-800 hover:text-emerald-900"
        >
          Preview the public link
        </a>
      </div>
    </div>
  );
}
