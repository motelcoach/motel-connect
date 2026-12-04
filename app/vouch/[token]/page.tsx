import type { Metadata } from "next";
import { getVouch } from "@/app/actions/vouch";
import { VouchResponse } from "@/components/vouch/VouchResponse";

export const metadata: Metadata = {
  title: "Confirm a reference | Motel Connect",
  description: "A former owner confirms a motel manager reference.",
};

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function VouchPage({ params }: PageProps) {
  const { token } = await params;
  const vouch = await getVouch(token);

  if (!vouch) {
    return (
      <section className="sky-canvas flex min-h-[100svh] items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-emerald-100 bg-white p-8 text-center">
          <h1 className="font-serif text-3xl font-medium text-slate-900">
            This link is not valid
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Ask the manager to send a new reference link.
          </p>
        </div>
      </section>
    );
  }

  return <VouchResponse token={token} vouch={vouch} />;
}
