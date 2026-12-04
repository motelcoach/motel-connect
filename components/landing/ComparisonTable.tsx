const rows = [
  {
    point: "Candidate quality",
    traditional: "Unverified resumes",
    portal: "Vetted & reference-checked",
  },
  {
    point: "System skills",
    traditional: "Self-claimed software knowledge",
    portal: "Live PMS testing",
  },
  {
    point: "Reference quality",
    traditional: "Hard to verify",
    portal: "Owner-confirmed links",
  },
  {
    point: "Hire guarantee",
    traditional: "None",
    portal: "6-month placement guarantee",
  },
];

export function ComparisonTable() {
  return (
    <section id="owners" className="bg-white px-6 py-24 md:px-8 md:py-28">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-amber-700">
          For owners
        </p>
        <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Clearer than public job boards.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
          Review unvetted managers free. Hire vetted managers with proof.
        </p>
      </div>

      <div className="mx-auto mt-14 max-w-3xl overflow-hidden rounded-2xl border border-emerald-100">
        <div className="grid grid-cols-3 bg-emerald-800 text-left text-base font-semibold text-white sm:text-lg">
          <div className="px-4 py-4 sm:px-5">Compare</div>
          <div className="border-l border-emerald-700 px-4 py-4 sm:px-5">
            Public boards
          </div>
          <div className="border-l border-emerald-700 bg-emerald-900/40 px-4 py-4 sm:px-5">
            Motel Connect
          </div>
        </div>
        {rows.map((row, index) => (
          <div
            key={row.point}
            className={`grid grid-cols-3 text-left text-base sm:text-lg ${
              index !== rows.length - 1 ? "border-b border-emerald-100" : ""
            }`}
          >
            <div className="bg-emerald-50/60 px-4 py-5 font-semibold text-slate-900 sm:px-5">
              {row.point}
            </div>
            <div className="border-l border-emerald-100 px-4 py-5 text-slate-500 sm:px-5">
              {row.traditional}
            </div>
            <div className="border-l border-emerald-100 bg-emerald-50/40 px-4 py-5 font-medium text-slate-800 sm:px-5">
              {row.portal}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10 text-center">
        <a
          href="/motel-owner"
          className="inline-flex items-center justify-center rounded-xl bg-emerald-800 px-7 py-4 text-lg font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          Browse vetted candidates
        </a>
      </div>
    </section>
  );
}
