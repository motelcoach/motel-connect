import Link from "next/link";

type ManagerShellProps = {
  title: string;
  children: React.ReactNode;
};

const links = [
  { href: "/motel-manager/hub", label: "Steps" },
  { href: "/motel-manager/references", label: "References" },
  { href: "/motel-manager/tests-and-courses", label: "Tests & Courses" },
  { href: "/motel-manager/interview", label: "Intro video" },
  { href: "/motel-manager/matching", label: "Locations" },
  { href: "/motel-manager/profile", label: "Profile" },
];

export function ManagerShell({ title, children }: ManagerShellProps) {
  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/motel-manager/hub"
            className="font-display text-2xl font-semibold tracking-tight text-slate-900"
          >
            Motel Connect
          </Link>
          <p className="text-sm font-medium text-amber-700 sm:text-base">
            {title}
          </p>
        </div>

        <nav className="mt-6 flex flex-wrap gap-2">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-100 hover:bg-emerald-50"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}
