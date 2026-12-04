export function Hero() {
  return (
    <section id="top" className="make-canvas relative h-svh overflow-hidden">
      <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
        <div className="flex w-full max-w-3xl flex-col items-center text-center">
          <p className="text-[11px] font-medium tracking-[0.32em] text-[#d4b483]/80 uppercase">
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

          <div className="mt-10 flex w-full max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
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
        </div>
      </div>
    </section>
  );
}
