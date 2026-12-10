"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type ManagerShellProps = {
  title: string;
  children: React.ReactNode;
};

const links = [
  { href: "/motel-manager/hub", label: "Steps" },
  { href: "/motel-manager/references", label: "References" },
  { href: "/motel-manager/tests-and-courses", label: "Tests & Courses" },
  { href: "/motel-manager/interview", label: "Intro video" },
  { href: "/motel-manager/jobs", label: "Jobs" },
  { href: "/motel-manager/messages", label: "Messages" },
  { href: "/motel-manager/profile", label: "Profile" },
];

function tabSelected(pathname: string, href: string) {
  if (href === "/motel-manager/hub") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ManagerShell({ title, children }: ManagerShellProps) {
  const pathname = usePathname();

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/motel-manager/hub"
          className="font-display text-2xl font-semibold tracking-tight text-slate-900"
        >
          Motel Connect
        </Link>
        <h1 className="sr-only">{title}</h1>

        <nav className="mt-6 flex flex-wrap gap-2" aria-label="Manager">
          {links.map((item) => {
            const selected = tabSelected(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-semibold",
                  selected
                    ? "bg-emerald-800 text-white"
                    : "bg-white text-emerald-900 ring-1 ring-emerald-100 hover:bg-emerald-50",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}
