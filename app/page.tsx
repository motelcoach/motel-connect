import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";

const NOTICES: Record<string, string> = {
  link: "That link has expired. Use Login and enter your email for a new one.",
  role: "No membership for that email. Request membership first.",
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
