import type { Metadata } from "next";
import { getClaimPrefill } from "@/app/actions/claim";
import { ClaimMotelForm } from "@/components/owner/ClaimMotelForm";

export const metadata: Metadata = {
  title: "Claim your motel | Motel Connect",
  description: "Claim the motel profile from a confirmed owner reference.",
};

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function ClaimMotelPage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  const prefill = token ? await getClaimPrefill(token) : null;

  if (!token || !prefill) {
    return (
      <section className="sky-canvas flex min-h-[100svh] items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-8 text-center">
          <h1 className="font-serif text-3xl font-medium text-slate-900">
            This claim link is not ready
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Please submit the quick 3-question reference first — then you can
            claim your motel profile on the next screen.
          </p>
        </div>
      </section>
    );
  }

  return <ClaimMotelForm token={token} prefill={prefill} />;
}
