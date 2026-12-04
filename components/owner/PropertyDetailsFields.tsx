"use client";

import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { requestBookingSoftware } from "@/app/actions/booking-software";
import {
  ACCOMMODATION_TYPES,
  CHANNEL_MANAGER_OPTIONS,
  CLEANING_EXPECTATIONS,
  MAINTENANCE_EXPECTATIONS,
  PETS_ALLOWED,
  PMS_OPTIONS,
  RESTAURANT_TASKS,
  SAME_AS_BOOKING,
  accommodationLabel,
  cleaningLabel,
  maintenanceLabel,
  petsLabel,
  restaurantLabel,
  type PropertyDefaults,
} from "@/lib/recruitment";
import { cn } from "@/lib/utils";

const fieldClass =
  "min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-4 text-lg outline-none focus:border-emerald-400";

function Pills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | "";
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div>
      <p className="mb-3 text-base font-semibold text-slate-800">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-full px-4 py-2 text-base font-semibold",
              value === option.value
                ? "bg-emerald-800 text-white"
                : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PropertyDetailsFields({
  value,
  onChange,
  approvedSoftware = [],
  trainOnSoftware,
}: {
  value: PropertyDefaults;
  onChange: (next: PropertyDefaults) => void;
  approvedSoftware?: string[];
  trainOnSoftware?: {
    checked: boolean;
    onChange: (checked: boolean) => void;
  };
}) {
  const [customSoftware, setCustomSoftware] = useState("");
  const [requestNote, setRequestNote] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const softwareOptions = [
    ...PMS_OPTIONS,
    ...approvedSoftware.filter(
      (name) => !PMS_OPTIONS.some((option) => option.toLowerCase() === name.toLowerCase()),
    ),
  ];
  const channelOptions = CHANNEL_MANAGER_OPTIONS.filter(
    (item) => item !== SAME_AS_BOOKING,
  );

  function patch(next: Partial<PropertyDefaults>) {
    onChange({ ...value, ...next });
  }

  function sendSoftware() {
    setRequestError(null);
    setRequestNote(null);
    startTransition(async () => {
      const result = await requestBookingSoftware(customSoftware);
      if (!result.ok) {
        setRequestError(result.error);
        return;
      }
      setCustomSoftware("");
      setRequestNote(
        result.data.status === "approved"
          ? "That booking software is already approved."
          : "Sent for approval. It will show for managers once it is approved.",
      );
    });
  }

  return (
    <div className="space-y-5">
      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Room count
        </span>
        <input
          value={value.roomCount}
          onChange={(event) => patch({ roomCount: event.target.value })}
          inputMode="numeric"
          className={fieldClass}
        />
      </label>

      <Pills
        label="Onsite residence"
        value={value.accommodationType}
        options={ACCOMMODATION_TYPES.map((item) => ({
          value: item,
          label: accommodationLabel(item),
        }))}
        onChange={(accommodationType) => patch({ accommodationType })}
      />

      <div>
        <Pills
          label="Booking software"
          value={value.primaryPms}
          options={softwareOptions.map((item) => ({ value: item, label: item }))}
          onChange={(primaryPms) => patch({ primaryPms })}
        />
        {trainOnSoftware ? (
          <label className="mt-4 flex items-start gap-3 text-base text-slate-800">
            <input
              type="checkbox"
              checked={trainOnSoftware.checked}
              onChange={(event) => trainOnSoftware.onChange(event.target.checked)}
              className="mt-1 accent-emerald-600"
            />
            Happy to train the right candidate on our booking software
          </label>
        ) : null}
        <div className="mt-4">
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">
              If your booking software is not listed, enter it here
            </span>
            <input
              value={customSoftware}
              onChange={(event) => setCustomSoftware(event.target.value)}
              className={fieldClass}
              placeholder="Booking software name"
            />
          </label>
          {requestError ? (
            <p className="mt-2 text-sm text-red-600">{requestError}</p>
          ) : null}
          {requestNote ? (
            <p className="mt-2 text-sm font-semibold text-emerald-800">{requestNote}</p>
          ) : null}
          <button
            type="button"
            onClick={sendSoftware}
            disabled={isPending || customSoftware.trim().length < 2}
            className="mt-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-emerald-200 px-5 text-base font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
          >
            {isPending ? (
              <>
                Sending
                <LoaderCircle className="h-4 w-4 animate-spin" />
              </>
            ) : (
              "Send for approval"
            )}
          </button>
        </div>
      </div>

      <Pills
        label="Channel manager"
        value={value.channelManager}
        options={channelOptions.map((item) => ({ value: item, label: item }))}
        onChange={(channelManager) => patch({ channelManager })}
      />

      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Reception hours
        </span>
        <input
          value={value.receptionHours}
          onChange={(event) => patch({ receptionHours: event.target.value })}
          placeholder="7:30am – 8:00pm"
          className={fieldClass}
        />
      </label>

      <Pills
        label="Cleaning expectations"
        value={value.cleaning}
        options={CLEANING_EXPECTATIONS.map((item) => ({
          value: item,
          label: cleaningLabel(item),
        }))}
        onChange={(cleaning) => patch({ cleaning })}
      />
      <Pills
        label="Maintenance expectations"
        value={value.maintenance}
        options={MAINTENANCE_EXPECTATIONS.map((item) => ({
          value: item,
          label: maintenanceLabel(item),
        }))}
        onChange={(maintenance) => patch({ maintenance })}
      />
      <Pills
        label="Pets in residence"
        value={value.pets}
        options={PETS_ALLOWED.map((item) => ({
          value: item,
          label: petsLabel(item),
        }))}
        onChange={(pets) => patch({ pets })}
      />
      <Pills
        label="Restaurant tasks"
        value={value.restaurant}
        options={RESTAURANT_TASKS.map((item) => ({
          value: item,
          label: restaurantLabel(item),
        }))}
        onChange={(restaurant) => patch({ restaurant })}
      />
    </div>
  );
}
