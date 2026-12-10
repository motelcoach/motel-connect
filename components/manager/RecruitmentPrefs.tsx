"use client";

import type { AbnWorkReady, ResidenceNeed } from "@/lib/recruitment";
import { cn } from "@/lib/utils";

export type RecruitmentPrefValues = {
  residence: ResidenceNeed;
  abnReady: AbnWorkReady;
  channels: string[];
  handsOnCleaning: boolean;
  cooking: boolean;
};

function Pills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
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

export function RecruitmentPrefs({
  value,
  onChange,
}: {
  value: RecruitmentPrefValues;
  onChange: (next: RecruitmentPrefValues) => void;
}) {
  function patch(next: Partial<RecruitmentPrefValues>) {
    onChange({ ...value, ...next });
  }

  return (
    <div className="space-y-5">
      <Pills
        label="Required residence"
        value={value.residence}
        options={[
          { value: "1", label: "1 Bedroom" },
          { value: "2", label: "2 Bedrooms" },
          { value: "3", label: "3 Bedrooms" },
        ]}
        onChange={(residence) => patch({ residence })}
      />
      <Pills
        label="ABN ready"
        value={value.abnReady}
        options={[
          { value: "yes_have_abn", label: "Yes" },
          { value: "happy_to_get_abn", label: "No" },
          { value: "payroll_only", label: "Employee only" },
        ]}
        onChange={(abnReady) => patch({ abnReady })}
      />
      <label className="flex items-start gap-3 text-base text-slate-800">
        <input
          type="checkbox"
          checked={value.handsOnCleaning}
          onChange={(event) => patch({ handsOnCleaning: event.target.checked })}
          className="mt-1 accent-emerald-600"
        />
        Happy with hands-on room cleaning if needed
      </label>
      <label className="flex items-start gap-3 text-base text-slate-800">
        <input
          type="checkbox"
          checked={value.cooking}
          onChange={(event) => patch({ cooking: event.target.checked })}
          className="mt-1 accent-emerald-600"
        />
        Experienced with commercial breakfast / restaurant cooking
      </label>
    </div>
  );
}
