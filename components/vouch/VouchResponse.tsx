"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import {
  declineVouch,
  sendVouchSms,
  submitVouch,
  type VouchView,
} from "@/app/actions/vouch";
import { cn } from "@/lib/utils";

type VouchResponseProps = {
  token: string;
  vouch: VouchView;
};

const EXPERIENCED = {
  division: `Did ${""} manage multiple motel divisions independently?`,
  rating: "Financial, cash and channel-manager oversight",
  trust: "Would you trust them to run the motel while you took a full week off?",
  divisionOptions: [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ],
  trustOptions: [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ],
};

export function VouchResponse({ token, vouch }: VouchResponseProps) {
  const [confirmed, setConfirmed] = useState(vouch.status === "confirmed");
  const [declined, setDeclined] = useState(vouch.status === "declined");
  const [division, setDivision] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [trust, setTrust] = useState("");
  const [smsCode, setSmsCode] = useState("");
  const [devCode, setDevCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const divisionPrompt = vouch.firstRole
    ? `How reliably did ${vouch.managerFirstName} handle front desk, guest issues, or assistant duties under pressure?`
    : `Did ${vouch.managerFirstName} manage multiple motel divisions independently?`;
  const ratingPrompt = vouch.firstRole
    ? "Cash handling, till and operational trustworthiness"
    : EXPERIENCED.rating;
  const trustPrompt = vouch.firstRole
    ? `Would you back ${vouch.managerFirstName} as ready to step into their first Motel or Relief Manager role?`
    : `Would you trust ${vouch.managerFirstName} to run ${vouch.motelName} while you took a full week off?`;
  const divisionOptions = vouch.firstRole
    ? [
        { value: "reliable", label: "Reliable" },
        { value: "mixed", label: "Mixed" },
        { value: "unreliable", label: "Unreliable" },
      ]
    : EXPERIENCED.divisionOptions;
  const trustOptions = vouch.firstRole
    ? [
        { value: "yes", label: "Yes" },
        { value: "not_yet", label: "Not yet" },
      ]
    : EXPERIENCED.trustOptions;

  useEffect(() => {
    if (!vouch.genericEmail || vouch.status !== "pending") return;
    void sendVouchSms(token).then((result) => {
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDevCode(result.devCode);
    });
  }, [token, vouch.genericEmail, vouch.status]);

  function confirm() {
    if (division === "" || rating == null || trust === "" || isPending) return;
    setError(null);
    startTransition(async () => {
      const result = await submitVouch(token, {
        division,
        rating,
        trust,
        smsCode,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.confirmed) setConfirmed(true);
    });
  }

  function decline() {
    if (isPending) return;
    setError(null);
    startTransition(async () => {
      const result = await declineVouch(token);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDeclined(true);
    });
  }

  return (
    <section className="sky-canvas min-h-[100svh] px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-lg rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <p className="text-sm font-semibold tracking-wide text-emerald-800 uppercase">
          Motel Connect
        </p>

        {confirmed ? (
          <div className="mt-4">
            <h1 className="font-serif text-3xl font-medium text-slate-900">
              Reference confirmed
            </h1>
            <p className="mt-3 text-lg text-slate-600">
              Thank you — your reference for {vouch.managerFirstName} is
              confirmed. Running {vouch.motelName} is relentless. Need a relief
              manager so you can take a weekend off, or hiring permanently?
              Claim {vouch.motelName}&apos;s profile to browse Verified
              managers in your area.
            </p>
            <Link
              href={`/motel-owner/claim?token=${token}`}
              className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
            >
              Claim {vouch.motelName} Profile
            </Link>
          </div>
        ) : declined ? (
          <div className="mt-4">
            <h1 className="font-serif text-3xl font-medium text-slate-900">
              Reference declined
            </h1>
            <p className="mt-3 text-lg text-slate-600">
              This link has been answered.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <h1 className="font-serif text-3xl font-medium text-slate-900">
              Confirm {vouch.managerFirstName}
            </h1>
            <p className="mt-3 text-lg text-slate-600">
              {vouch.ownerName} at {vouch.motelName}. Three short questions.
            </p>

            <fieldset className="mt-6 space-y-3 text-left">
              <legend className="text-base font-semibold text-slate-900">
                {divisionPrompt}
              </legend>
              <div className="flex flex-wrap gap-2">
                {divisionOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setDivision(option.value)}
                    className={cn(
                      "rounded-full px-4 py-2 text-base font-semibold",
                      division === option.value
                        ? "bg-emerald-800 text-white"
                        : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-6 space-y-3 text-left">
              <legend className="text-base font-semibold text-slate-900">
                {ratingPrompt}
              </legend>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    className={cn(
                      "h-12 w-12 rounded-full text-base font-semibold",
                      rating === value
                        ? "bg-emerald-800 text-white"
                        : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-6 space-y-3 text-left">
              <legend className="text-base font-semibold text-slate-900">
                {trustPrompt}
              </legend>
              <div className="flex flex-wrap gap-2">
                {trustOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTrust(option.value)}
                    className={cn(
                      "rounded-full px-4 py-2 text-base font-semibold",
                      trust === option.value
                        ? "bg-emerald-800 text-white"
                        : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {vouch.genericEmail ? (
              <label className="mt-6 block text-left">
                <span className="mb-2 block text-base font-semibold text-slate-800">
                  Text code
                </span>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={smsCode}
                  onChange={(event) => setSmsCode(event.target.value)}
                  className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                  placeholder="6-digit code"
                />
                {devCode ? (
                  <span className="mt-2 block text-sm text-slate-500">
                    Local development code: 123456
                  </span>
                ) : (
                  <span className="mt-2 block text-sm text-slate-500">
                    Sent to the mobile number on this reference.
                  </span>
                )}
              </label>
            ) : null}

            {error ? <p className="mt-4 text-base text-red-600">{error}</p> : null}

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                disabled={isPending}
                onClick={confirm}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {isPending ? (
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                ) : (
                  "Confirm this manager"
                )}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={decline}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 bg-white px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
              >
                Decline
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
