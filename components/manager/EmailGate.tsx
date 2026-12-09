import Link from "next/link";
import type { SignupRole } from "@/lib/types";

type EmailGateProps = {
  title: string;
  body: string;
  role?: SignupRole;
};

export function EmailGate({ title, body, role = "manager" }: EmailGateProps) {
  const href =
    role === "owner"
      ? "/motel-owner"
      : role === "specialist"
        ? "/motel-specialist"
        : "/motel-manager";
  const label =
    role === "owner"
      ? "Continue as Motel Owner"
      : role === "specialist"
        ? "Continue as a specialist"
        : "Continue as Motel Manager";

  return (
    <section className="sky-canvas flex min-h-[100svh] items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-8 text-center">
        <h1 className="font-serif text-3xl font-medium text-slate-900">
          {title}
        </h1>
        <p className="mt-3 text-lg text-slate-600">{body}</p>
        <Link
          href={href}
          className="mt-6 inline-flex rounded-xl bg-emerald-800 px-5 py-3 text-lg font-semibold text-white hover:bg-emerald-700"
        >
          {label}
        </Link>
      </div>
    </section>
  );
}
