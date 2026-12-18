import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Continue | Motel Connect",
  description: "Click Continue to access your account.",
};

type PageProps = {
  searchParams: Promise<{
    email?: string;
    token?: string;
    token_hash?: string;
    type?: string;
    next?: string;
  }>;
};

export default async function ConfirmLoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const email = params.email ?? "";
  const token = params.token ?? "";
  const tokenHash = params.token_hash ?? "";
  const type = params.type ?? "";
  const next = params.next ?? "";
  const ready = type.length > 0 && (token.length > 0 || tokenHash.length > 0);

  return (
    <section className="sky-canvas relative min-h-[100svh] overflow-hidden">
      <div className="absolute inset-x-0 top-0 z-50">
        <nav className="mx-auto flex max-w-5xl items-center px-6 py-6 md:px-8">
          <Link
            href="/"
            className="font-display text-2xl font-semibold tracking-tight text-slate-900"
          >
            Motel Connect
          </Link>
        </nav>
      </div>

      <div className="relative mx-auto flex min-h-[100svh] max-w-3xl flex-col items-center justify-center px-6 py-28 text-center md:px-8">
        <h1 className="font-display text-4xl font-semibold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl">
          Click Continue to access your account.
        </h1>
        {ready ? (
          <form method="post" action="/auth/confirm/open" className="mt-10">
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="token_hash" value={tokenHash} />
            <input type="hidden" name="type" value={type} />
            <input type="hidden" name="next" value={next} />
            <button
              type="submit"
              className="inline-flex min-h-14 items-center justify-center rounded-xl bg-emerald-800 px-6 text-lg font-semibold text-white hover:bg-emerald-700"
            >
              Continue
            </button>
          </form>
        ) : (
          <Link
            href="/login"
            className="mt-10 inline-flex min-h-14 items-center justify-center rounded-xl bg-emerald-800 px-6 text-lg font-semibold text-white hover:bg-emerald-700"
          >
            Back to login
          </Link>
        )}
      </div>
    </section>
  );
}
