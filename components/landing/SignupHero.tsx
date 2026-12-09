"use client";

import { FormEvent, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Check, ArrowRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { createSignup } from "@/app/actions/signup";
import { DevLoginLink } from "@/components/landing/DevLoginLink";
import type { SignupRole } from "@/lib/types";

type SignupHeroProps = {
  role: SignupRole;
  headline: string;
  subheadline: string;
  ticks: string[];
};

export function SignupHero({
  role,
  headline,
  subheadline,
  ticks,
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
    <section className="sky-canvas relative min-h-[100svh] overflow-hidden">
      <div className="absolute inset-x-0 top-0 z-50">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6 md:px-8">
          <Link
            href="/"
            className="font-display text-2xl font-semibold tracking-tight text-slate-900"
          >
            Motel Connect
          </Link>
          <Link
            href={
              role === "manager"
                ? "/motel-owner"
                : role === "owner"
                  ? "/motel-manager"
                  : "/"
            }
            className="text-right text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 sm:text-base"
          >
            {role === "manager"
              ? "I'm a Motel Owner"
              : role === "owner"
                ? "I'm a Motel Manager"
                : "Motel Owner or Manager"}
          </Link>
        </nav>
      </div>

      <div className="relative mx-auto flex min-h-[100svh] max-w-3xl flex-col items-center justify-center px-6 pb-16 pt-28 text-center md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full"
        >
          <h1 className="font-display text-4xl font-semibold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl md:text-6xl">
            {headline}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
            {subheadline}
          </p>

          <div className="mx-auto mt-10 max-w-lg">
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
                className="rounded-2xl border border-emerald-100 bg-white p-3 sm:p-4"
              >
                <label htmlFor="email" className="sr-only">
                  Email address
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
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
                    className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-6 text-lg font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {isPending ? (
                      <>
                        Sending
                        <LoaderCircle className="h-5 w-5 animate-spin" />
                      </>
                    ) : (
                      <>
                        Email me a link
                        <ArrowRight className="h-5 w-5" />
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
          </div>
        </motion.div>
      </div>
    </section>
  );
}
