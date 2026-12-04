import Link from "next/link";

const links = [
  { href: "/motel-owner/browse", label: "Browse" },
  { href: "/motel-owner/kyb", label: "Your motel" },
  { href: "/motel-owner/openings", label: "Roles" },
  { href: "/motel-owner/placements", label: "Hires" },
];

export function OwnerHeader({
  email,
  eyebrow,
}: {
  email: string;
  eyebrow: string;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="font-serif text-2xl font-semibold tracking-tight text-slate-900"
        >
          Motel Connect
        </Link>
        <p className="text-sm font-medium text-emerald-800 sm:text-base">
          {eyebrow} · {email}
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
    </div>
  );
}
