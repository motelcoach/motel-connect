"use client";

import { motion } from "framer-motion";

const steps = [
  "Verified Managers and Owner Profiles.",
  "Managers are reviewed and reference-checked.",
  "Managers are tested on the systems your motel uses and the complexity your motel requires.",
  "6-month placement guarantee, or your next recruit is free.",
];

export function VettingEngine() {
  return (
    <section id="how-it-works" className="bg-white px-6 py-24 md:px-8 md:py-28">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-amber-700">
          How it works
        </p>
        <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Clear steps. Trusted placements.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
          Built for motel owners and managers that seek trusted, quality job
          placements and recruitment.
        </p>
      </div>

      <ol className="mx-auto mt-16 max-w-3xl space-y-8">
        {steps.map((step, index) => (
          <motion.li
            key={step}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.35, delay: index * 0.06 }}
            className="flex gap-5 text-left sm:gap-7"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-800 font-display text-xl font-semibold text-amber-100">
              {index + 1}
            </span>
            <p className="pt-2 font-display text-2xl font-medium leading-snug text-slate-900 sm:text-3xl">
              {step}
            </p>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
