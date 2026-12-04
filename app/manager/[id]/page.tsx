import type { Metadata } from "next";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
import Link from "next/link";
import { ProfileResume } from "@/components/shared/ProfileResume";
import { visibleTags } from "@/lib/profile-display";
import { getPublicManager, shareDescription } from "@/lib/public-manager";

async function shareOrigin() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (configured && !/localhost|127\.0\.0\.1/.test(configured)) return configured;
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "https";
  if (!host) return "http://localhost:3000";
  return `${proto}://${host}`;
}

type SharePageProps = {
  params: Promise<{ id: string }>;
};


const PRIVATE_TITLE = "Motel Connect — Australian Motel Talent Network";

export async function generateMetadata({
  params,
}: SharePageProps): Promise<Metadata> {
  const { id } = await params;
  const card = await getPublicManager(id);
  const origin = await shareOrigin();
  const path = `/manager/${id}`;

  if (!card?.isPublic || !card.fullName) {
    const description = "Australian motel managers and owners, in one private network.";
    return {
      metadataBase: new URL(origin),
      title: PRIVATE_TITLE,
      description,
      robots: { index: false, follow: false },
      openGraph: {
        title: PRIVATE_TITLE,
        description,
        url: `${origin}${path}`,
        siteName: "Motel Connect",
        type: "website",
        locale: "en_AU",
      },
      twitter: {
        card: "summary_large_image",
        title: PRIVATE_TITLE,
        description,
      },
    };
  }

  const title = `${card.fullName} | Motel Connect`;
  const description = shareDescription(card);
  const canonical = `${origin}/manager/${card.id}`;

  return {
    metadataBase: new URL(origin),
    title,
    description,
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "Motel Connect",
      type: "profile",
      locale: "en_AU",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicManagerPage({ params }: SharePageProps) {
  const { id } = await params;
  const card = await getPublicManager(id);
  const visible = Boolean(card?.isPublic && card.fullName);

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="font-serif text-2xl font-semibold tracking-tight text-slate-900"
        >
          Motel Connect
        </Link>

        {visible && card ? (
          <ProfileResume
            name={card.fullName ?? ""}
            location={card.location ?? ""}
            photoUrl={card.avatarPath ? `/manager/${card.id}/photo` : null}
            vetted={card.vetted}
            firstRole={card.firstRole}
            guestpoint={card.guestpoint}
            yearsLabel={card.yearsLabel}
            roomsLabel={card.roomsLabel}
            trustLabel={card.trustLabel}
            roles={visibleTags(card.roles)}
            regions={visibleTags(card.preferredRegions)}
            skillGroups={[
              { label: "Booking software", values: visibleTags(card.systems) },
              { label: "Channel manager", values: visibleTags(card.channelManagers) },
              { label: "Computer", values: visibleTags(card.computerSkills) },
              { label: "Marketing", values: visibleTags(card.marketingSkills) },
            ]}
            experiences={card.experiences.map((entry) => ({
              name: entry.motelName,
              role: entry.role,
              meta: `${entry.rooms} rooms · ${entry.duration}`,
            }))}
            footer={
              <div className="border-t border-emerald-950/10 bg-emerald-950/[0.03] px-6 py-5 sm:px-8">
                <p className="text-base text-slate-700">
                  <Link href="/motel-owner" className="font-semibold text-emerald-800">
                    Motel Owner?
                  </Link>{" "}
                  <Link href="/login" className="font-semibold text-emerald-800">
                    Sign in free
                  </Link>{" "}
                  to watch their intro video and request contact details.
                </p>
              </div>
            }
          />
        ) : (
          <div className="mt-10 rounded-2xl border border-emerald-100 bg-white p-6 shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] sm:p-8">
              <h1 className="font-serif text-4xl font-medium text-slate-900">
                This manager is not currently looking for work
              </h1>
              <p className="mt-3 text-lg text-slate-600">
                Register or log in to view other suitable candidates.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/motel-owner"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
                >
                  I&apos;m a Motel Owner
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50"
                >
                  Log in
                </Link>
              </div>
          </div>
        )}
      </div>
    </section>
  );
}
