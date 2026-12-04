"use client";

import { motion } from "framer-motion";
import { BadgeCheck } from "lucide-react";

export function CandidatePreview() {
  return (
    <section id="managers" className="sky-canvas px-6 py-24 md:px-8 md:py-28">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-amber-700">
          For managers
        </p>
        <h2 className="mt-4 font-display text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Show owners you&apos;re vetted — not just another resume.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
          Get reference-checked, system-tested, and ranked so owners can see
          proof of quality before they hire.
        </p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.45 }}
          className="soft-panel mx-auto mt-12 max-w-lg rounded-2xl p-8 text-left"
        >
          <p className="inline-flex items-center gap-2 text-base font-semibold text-emerald-800">
            <BadgeCheck className="h-5 w-5 text-amber-600" />
            Vetted Tier 3 Manager · Orlando, FL
          </p>
          <h3 className="mt-4 font-display text-3xl font-semibold text-slate-900">
            Regional Operations Lead
          </h3>
          <p className="mt-3 text-lg text-slate-600">
            12 years experience · Managed 60+ rooms · 2 former owner
            endorsements
          </p>
          <p className="mt-5 text-base font-semibold text-slate-800">
            PMS tested · Open to roles in Florida
          </p>

          <ul className="mt-8 space-y-3 border-t border-emerald-100 pt-6 text-lg text-slate-700">
            <li className="flex items-center gap-3">
              <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-600" />
              Reference-checked by former owners
            </li>
            <li className="flex items-center gap-3">
              <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-600" />
              Live PMS skill assessment completed
            </li>
            <li className="flex items-center gap-3">
              <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-600" />
              Video screening reviewed
            </li>
          </ul>
        </motion.div>

        <a
          href="/motel-manager"
          className="mt-10 inline-flex items-center justify-center rounded-xl bg-emerald-800 px-7 py-4 text-lg font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          Get vetted
        </a>
      </div>
    </section>
  );
}
