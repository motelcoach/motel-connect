"use client";

import { motion } from "framer-motion";

export function FooterCTA() {
  return (
    <section id="get-started" className="bg-white px-6 py-24 md:px-8 md:pb-16 md:pt-28">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
        className="mx-auto max-w-3xl text-center"
      >
        <h2 className="font-display text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Ready when you are.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-slate-600 sm:text-xl">
          Whether you manage a property or own one, start with a vetted path.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href="/motel-manager"
            className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-800 px-7 py-4 text-lg font-semibold text-white transition-colors hover:bg-emerald-700 sm:w-auto"
          >
            Motel Manager
          </a>
          <a
            href="/motel-owner"
            className="inline-flex w-full items-center justify-center rounded-xl border border-emerald-200 px-7 py-4 text-lg font-semibold text-emerald-900 transition-colors hover:bg-emerald-50 sm:w-auto"
          >
            Motel Owner
          </a>
        </div>
      </motion.div>

      <footer className="mx-auto mt-20 flex max-w-5xl flex-col items-center justify-between gap-2 border-t border-emerald-100 pt-8 text-base text-slate-500 sm:flex-row">
        <p className="font-display text-lg font-semibold text-slate-800">
          Motel Connect
        </p>
        <p>Vetted motel manager placement</p>
      </footer>
    </section>
  );
}
