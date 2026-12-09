export function Hero({ notice }: { notice?: string | null }) {
  return (
    <section id="top" className="make-canvas relative h-svh overflow-hidden">
      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 pb-32 sm:pb-0">
        <div className="flex w-full max-w-3xl flex-col items-center text-center">
          <p className="max-w-full text-[10px] leading-relaxed font-medium tracking-[0.14em] text-[#d4b483]/80 uppercase sm:text-[11px] sm:tracking-[0.32em]">
            Private Australian motel network
          </p>

          <h1 className="mt-6 font-display text-[2.7rem] leading-[1.05] font-medium tracking-tight text-white sm:text-6xl md:text-[4.4rem]">
            <span className="text-[#d4b483] italic">Trusted</span> Motel Manager
            <br />
            Recruitment
          </h1>

          <p className="mt-6 text-base text-white/75 sm:text-lg">
            Recruit Relief, Permanent, Couple and Individual Motel Managers.
          </p>
          {notice ? (
            <p className="mt-4 max-w-md text-sm text-[#d4b483]">{notice}</p>
          ) : null}

          <div className="mt-10 hidden w-full max-w-md flex-col gap-3 sm:flex sm:max-w-none sm:flex-row sm:justify-center">
            <a
              href="/motel-owner"
              className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-transparent px-7 py-3.5 text-base font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/5"
            >
              I&apos;m a Motel Owner
            </a>
            <a
              href="/motel-manager"
              className="inline-flex items-center justify-center rounded-lg bg-[#10b981] px-7 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#059669]"
            >
              I&apos;m a Motel Manager
            </a>
          </div>
          <a
            href="/motel-specialist"
            className="mt-8 hidden max-w-xl text-sm font-medium text-[#d4b483] underline-offset-4 hover:underline sm:inline"
          >
            I&apos;m a specialist and work directly with Motel Owners or Managers.
          </a>
        </div>
      </div>

      <a
        href="/motel-specialist"
        className="absolute inset-x-6 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 text-center text-xs leading-snug font-medium text-[#d4b483] sm:hidden"
      >
        I&apos;m a specialist and work directly with Motel Owners or Managers.
      </a>

      <div className="absolute inset-x-0 bottom-0 z-20 grid grid-cols-2 pb-[env(safe-area-inset-bottom)] sm:hidden">
        <a
          href="/motel-manager"
          className="flex min-h-14 items-center justify-center bg-[#10b981] px-3 text-center text-sm font-semibold text-white"
        >
          Motel Manager
        </a>
        <a
          href="/motel-owner"
          className="flex min-h-14 items-center justify-center border-l border-white/15 bg-[#0c3b30] px-3 text-center text-sm font-semibold text-[#d4b483]"
        >
          Motel Owner
        </a>
      </div>
    </section>
  );
}
