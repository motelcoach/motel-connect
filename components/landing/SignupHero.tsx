"use client";

import { FormEvent, useState, useTransition, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, LoaderCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { createSignup } from "@/app/actions/signup";
import { DevLoginLink } from "@/components/landing/DevLoginLink";
import type { SignupRole } from "@/lib/types";

type SignupHeroProps = {
  role: SignupRole;
  headline: ReactNode;
  subheadline?: string;
  ticks?: string[];
};

export function SignupHero({
  role,
  headline,
  subheadline,
  ticks = [],
}: SignupHeroProps) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [devUrl, setDevUrl] = useState<string | undefined>();
  const [emailed, setEmailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || isPending) return;

    setError(null);

    startTransition(async () => {
      const result = await createSignup({ email, role });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setDevUrl(result.devUrl);
      setEmailed(Boolean(result.emailed));
      setSubmitted(true);
    });
  }

  return (
    <section
      className={
        role === "specialist"
          ? "relative min-h-[100svh] bg-[#e7f2ec]"
          : "sky-canvas relative min-h-[100svh] overflow-hidden"
      }
    >
      <div className="fixed inset-x-0 top-0 z-50">
        <nav className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-6 py-6 md:px-8">
          <Link
            href="/"
            className="font-display text-2xl font-semibold tracking-tight text-slate-900"
          >
            Motel Connect
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/login"
              className="inline-flex min-h-10 items-center rounded-full bg-[#0c3b30] px-4 text-sm font-semibold text-white"
            >
              Login
            </Link>
          </div>
        </nav>
      </div>

      <div
        className={`relative mx-auto flex min-h-[100svh] max-w-3xl flex-col items-center px-6 text-center md:px-8 ${
          role === "specialist"
            ? "justify-center pb-28 pt-24"
            : "justify-center pb-16 pt-28"
        }`}
      >
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className={
            role === "specialist"
              ? "w-full max-w-xl rounded-3xl border border-emerald-950/10 bg-white px-6 py-8 shadow-[0_24px_60px_-28px_rgba(6,44,30,0.35)] sm:px-10 sm:py-10"
              : "w-full"
          }
        >
          {role === "specialist" ? (
            <p className="text-[11px] font-semibold tracking-[0.22em] text-[#b8860b] uppercase">
              Industry Experts
            </p>
          ) : null}
          <h1
            className={
              role === "specialist"
                ? "mx-auto mt-4 max-w-lg font-display text-2xl font-normal leading-snug tracking-tight text-slate-800"
                : "font-display text-4xl font-semibold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl md:text-6xl"
            }
          >
            {headline}
          </h1>
          {subheadline ? (
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
              {subheadline}
            </p>
          ) : null}

          <div className={role === "specialist" ? "mt-8" : "mx-auto mt-10 max-w-lg"}>
            {submitted ? (
              <div className="rounded-2xl border border-emerald-200 bg-white px-6 py-8">
                <p className="text-xl font-semibold text-slate-900">
                  {emailed
                    ? "Check your inbox for your private login link"
                    : "No email went out. Open the login link below."}
                </p>
                {emailed ? (
                  <p className="mt-2 text-lg text-slate-600">
                    Open the newest email on this computer. It returns here.
                  </p>
                ) : null}
                <DevLoginLink url={devUrl} />
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className={
                  role === "specialist"
                    ? ""
                    : "rounded-2xl border border-emerald-100 bg-white p-3 sm:p-4"
                }
              >
                <label htmlFor="email" className="sr-only">
                  Email address
                </label>
                <div
                  className={
                    role === "specialist"
                      ? "flex flex-col gap-3"
                      : "flex flex-col gap-3 sm:flex-row"
                  }
                >
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter your email"
                    disabled={isPending}
                    className="min-h-14 flex-1 rounded-xl border border-emerald-100 bg-white px-4 text-lg text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-400 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={isPending}
                    className={`inline-flex min-h-14 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-800 px-6 text-lg font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 ${
                      role === "specialist" ? "w-full" : ""
                    }`}
                  >
                    {isPending ? (
                      <>
                        Sending
                        <LoaderCircle className="h-5 w-5 animate-spin" />
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-5 w-5" />
                        Request Membership
                      </>
                    )}
                  </button>
                </div>
                {error ? (
                  <p className="mt-3 px-1 text-left text-base text-red-600">
                    {error}
                  </p>
                ) : null}
              </form>
            )}

            {ticks.length > 0 ? (
              <ul className="mt-8 space-y-3 text-left">
                {ticks.map((tick) => (
                  <li
                    key={tick}
                    className="flex items-start gap-3 text-lg text-slate-700"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                    </span>
                    {tick}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </motion.div>
      </div>
      {role === "specialist" ? (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-[#0c3b30] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-lg gap-2">
            <Link
              href="/motel-owner"
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-white/25 px-3 text-center text-sm font-semibold text-[#d4b483] hover:bg-white/5"
            >
              I&apos;m a Motel Owner
            </Link>
            <Link
              href="/motel-manager"
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[#10b981] px-3 text-center text-sm font-semibold text-white hover:bg-[#059669]"
            >
              I&apos;m a Motel Manager
            </Link>
          </div>
        </div>
      ) : null}
    </section>
  );
}
