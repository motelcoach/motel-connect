"use client";

import { FormEvent, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { ArrowRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { requestMagicLink } from "@/app/actions/auth";
import { DevLoginLink } from "@/components/landing/DevLoginLink";

type LoginHeroProps = {
  initialError?: string | null;
};

export function LoginHero({ initialError = null }: LoginHeroProps) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [devUrl, setDevUrl] = useState<string | undefined>();
  const [emailed, setEmailed] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || isPending) return;

    setError(null);

    startTransition(async () => {
      const result = await requestMagicLink({ email });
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
        </nav>
      </div>

      <div className="relative mx-auto flex min-h-[100svh] max-w-3xl flex-col items-center justify-center px-6 pb-28 pt-28 text-center md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full"
        >
          <h1 className="font-display text-4xl font-semibold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl md:text-6xl">
            Sign in to Motel Connect.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
            Enter the email on your membership. The link opens your account.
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
                <label htmlFor="login-email" className="sr-only">
                  Email address
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    id="login-email"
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
          </div>
        </motion.div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 bg-[#0c3b30] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-lg gap-2">
          <Link
            href="/motel-owner"
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-white/25 px-3 text-center text-sm font-semibold text-[#d4b483] hover:bg-white/5"
          >
            New Owner
          </Link>
          <Link
            href="/motel-manager"
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[#10b981] px-3 text-center text-sm font-semibold text-white hover:bg-[#059669]"
          >
            New Manager
          </Link>
        </div>
      </div>
    </section>
  );
}
