"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const faqs = [
  {
    q: "What does “vetted” mean for a manager?",
    a: "Every manager is profile-verified, reference-checked with former owners, and assessed on the PMS systems and complexity motels actually use.",
  },
  {
    q: "How do you verify former owner references?",
    a: "We send a short magic-link to verified property records. Former owners confirm your work directly — no forged letters or phone games.",
  },
  {
    q: "How much does it cost for owners?",
    a: "Pay when you hire. Managers can join and get vetted at no cost. Permanent placements are backed by our 6-month guarantee.",
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="bg-emerald-50/40 px-6 py-24 md:px-8 md:py-28">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-center font-display text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Common questions
        </h2>

        <div className="mt-12 divide-y divide-emerald-100 border-y border-emerald-100">
          {faqs.map((item, index) => {
            const open = openIndex === index;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenIndex(open ? null : index)}
                  className="flex w-full items-center justify-between gap-4 py-6 text-left"
                >
                  <span className="text-xl font-semibold text-slate-900 sm:text-2xl">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-6 w-6 shrink-0 text-slate-500 transition-transform duration-200",
                      open && "rotate-180",
                    )}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {open ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="pb-6 text-lg leading-relaxed text-slate-600 sm:text-xl">
                        {item.a}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
