import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";

export default function Home() {
  return (
    <div className="relative h-svh overflow-hidden bg-[#0c3b30]">
      <Navbar />
      <Hero />
    </div>
  );
}
