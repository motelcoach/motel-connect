import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";

const NOTICES: Record<string, string> = {
  link: "That link has expired. Choose Motel Manager or Motel Owner and enter your email for a new one.",
  role: "Choose Motel Manager or Motel Owner, then enter the email you used to join.",
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="relative h-svh overflow-hidden bg-[#0c3b30]">
      <Navbar />
      <Hero notice={params.error ? NOTICES[params.error] ?? null : null} />
    </div>
  );
}
