import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCorridorStats } from "@/lib/corridor-stats";
import { CORRIDORS, corridorBySlug } from "@/lib/corridors";

type LocationPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return CORRIDORS.map((corridor) => ({ slug: corridor.slug }));
}

export async function generateMetadata({
  params,
}: LocationPageProps): Promise<Metadata> {
  const { slug } = await params;
  const corridor = corridorBySlug(slug);
  if (!corridor) return { title: "Locations | Motel Connect" };

  return {
    title: `${corridor.title} motel managers | Motel Connect`,
    description: `Join the ${corridor.title} motel talent pool. Owners hire directly. Not an ad for one vacancy.`,
  };
}

export default async function LocationPage({ params }: LocationPageProps) {
  const { slug } = await params;
  const corridor = corridorBySlug(slug);
  if (!corridor) notFound();

  const stats = await getCorridorStats(slug);
  const counts = stats ?? {
    total: 0,
    vetted: 0,
    firstRole: 0,
    couple: 0,
    relief: 0,
  };

  const figures = [
    { label: `Managers open to ${corridor.title}`, value: counts.total },
    { label: "Verified", value: counts.vetted },
    { label: "First role", value: counts.firstRole },
    { label: "Open to couple roles", value: counts.couple },
    { label: "Open to relief", value: counts.relief },
  ].filter((figure) => figure.value > 0);

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="font-serif text-2xl font-semibold tracking-tight text-slate-900"
        >
          Motel Connect
        </Link>

        <div className="mt-10 rounded-2xl border border-emerald-100 bg-white p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
            Expression of interest
          </p>
          <h1 className="mt-3 font-serif text-4xl font-medium text-slate-900">
            {corridor.title}
          </h1>
          <p className="mt-4 text-lg text-slate-700">{corridor.summary}</p>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Join our {corridor.title} talent pool for upcoming permanent,
            couple, and relief motel roles. Motel owners hire directly.
          </p>

          {figures.length > 0 ? (
          <dl className="mt-8 grid gap-3 sm:grid-cols-2">
            {figures.map((figure) => (
              <div
                key={figure.label}
                className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-4"
              >
                <dt className="text-sm font-semibold text-emerald-800">
                  {figure.label}
                </dt>
                <dd className="mt-1 font-serif text-3xl font-medium text-slate-900">
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>
          ) : null}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/motel-owner"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
            >
              I&apos;m a Motel Owner
            </Link>
            <Link
              href="/motel-manager"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-5 text-lg font-semibold text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-50"
            >
              I&apos;m a Motel Manager
            </Link>
          </div>
          <p className="mt-6 text-sm text-slate-500">
            General talent pool expression of interest, not an ad for one
            specific vacancy.
          </p>
        </div>
      </div>
    </section>
  );
}
