import type { Metadata } from "next";
import { getConciergeReview } from "@/app/actions/concierge";
import { ApproveRolePanel } from "@/components/owner/ApproveRolePanel";

export const metadata: Metadata = {
  title: "Review your role | Motel Connect",
  description: "Approve a prepared motel role listing.",
};

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function ApproveRolePage({ params }: PageProps) {
  const { token } = await params;
  const review = await getConciergeReview(token);

  if (!review) {
    return (
      <section className="sky-canvas flex min-h-[100svh] items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-emerald-100 bg-white p-8 text-center">
          <h1 className="font-serif text-3xl font-medium text-slate-900">
            This link is not valid
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Ask Motel Connect to send a fresh approval link.
          </p>
        </div>
      </section>
    );
  }

  return <ApproveRolePanel review={review} />;
}
