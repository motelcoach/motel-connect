export function Navbar() {
  return (
    <header className="absolute inset-x-0 top-0 z-50">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 md:px-10">
        <a
          href="/"
          className="text-[11px] font-semibold tracking-[0.28em] text-white/90 uppercase"
        >
          Motel Connect
        </a>
        <a
          href="/login"
          className="inline-flex min-h-10 items-center rounded-full border border-[#d4b483]/70 px-4 text-sm font-semibold text-[#d4b483]"
        >
          Login
        </a>
      </nav>
    </header>
  );
}
