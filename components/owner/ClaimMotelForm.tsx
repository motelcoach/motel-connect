"use client";

import { FormEvent, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { claimMotelProfile, type ClaimPrefill } from "@/app/actions/claim";
import { DevLoginLink } from "@/components/landing/DevLoginLink";

type ClaimMotelFormProps = {
  token: string;
  prefill: ClaimPrefill;
};

export function ClaimMotelForm({ token, prefill }: ClaimMotelFormProps) {
  const [motelName, setMotelName] = useState(prefill.motelName);
  const [abn, setAbn] = useState(prefill.abn);
  const [fullName, setFullName] = useState(prefill.fullName);
  const [email, setEmail] = useState(prefill.email);
  const [phone, setPhone] = useState(prefill.phone);
  const [notice, setNotice] = useState<string | null>(null);
  const [devUrl, setDevUrl] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setError(null);
    startTransition(async () => {
      const result = await claimMotelProfile({
        token,
        motelName,
        abn,
        fullName,
        email,
        phone,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDevUrl(result.devUrl);
      setNotice(
        result.emailed
          ? "Profile claimed. Check your email for a link to browse managers."
          : "Profile claimed. Sign in with this email to browse managers.",
      );
    });
  }

  return (
    <section className="sky-canvas min-h-[100svh] px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-lg rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <p className="text-sm font-semibold tracking-wide text-emerald-800 uppercase">
          Motel Connect
        </p>
        <h1 className="mt-4 font-serif text-3xl font-medium text-slate-900">
          Claim {prefill.motelName}
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          These details came from your reference. Save them to open the owner side.
        </p>

        {notice ? (
          <div className="mt-6 rounded-xl bg-emerald-100 px-4 py-3 text-base font-semibold text-emerald-900">
            <p>{notice}</p>
            <DevLoginLink url={devUrl} />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                Your name
              </span>
              <input
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                required
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                Email
              </span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                required
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                Phone
              </span>
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                required
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                Motel name
              </span>
              <input
                value={motelName}
                onChange={(event) => setMotelName(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                required
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                ABN
              </span>
              <input
                value={abn}
                onChange={(event) => setAbn(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                required
              />
            </label>
            {error ? <p className="text-base text-red-600">{error}</p> : null}
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {isPending ? (
                <>
                  Saving
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                </>
              ) : (
                "Claim this motel"
              )}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
