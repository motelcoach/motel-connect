import type { ReactNode } from "react";
import { MapPin } from "lucide-react";
import { FirstRoleBadge } from "@/components/shared/FirstRoleBadge";
import { GuestPointBadge } from "@/components/shared/GuestPointBadge";
import { VettingBadge } from "@/components/shared/VettingBadge";
import { profileInitials } from "@/lib/profile-display";
import type { VettingStatus } from "@/lib/types";

export const quietPillClass =
  "inline-flex items-center rounded-full border border-emerald-950/10 bg-emerald-950/[0.04] px-3 py-1 text-sm font-semibold text-emerald-950";

export const profileCardClass =
  "mt-10 overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)]";

function TagList({ values }: { values: string[] }) {
  if (values.length === 0) {
    return <p className="text-base text-slate-500">Not set</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {values.map((value) => (
        <span key={value} className={quietPillClass}>
          {value}
        </span>
      ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-1 py-4 sm:px-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
        {label}
      </p>
      <p className="mt-1 font-serif text-xl font-medium text-slate-900">{value}</p>
    </div>
  );
}

export type ResumeExperience = {
  name: string;
  role: string;
  meta: string;
};

export function ProfileResume({
  name,
  location,
  photoUrl,
  avatar,
  vetted,
  firstRole,
  guestpoint,
  contact,
  yearsLabel,
  roomsLabel,
  trustLabel,
  roles,
  regions,
  skillGroups,
  skills,
  experiences,
  statusControl,
  lead,
  footer,
}: {
  name: string;
  location: string;
  photoUrl?: string | null;
  avatar?: ReactNode;
  vetted: boolean;
  firstRole: boolean;
  guestpoint: boolean;
  contact?: string | null;
  yearsLabel: string;
  roomsLabel: string;
  trustLabel: string;
  roles: string[];
  regions: string[];
  skillGroups?: { label: string; values: string[] }[];
  skills?: ReactNode;
  experiences: ResumeExperience[];
  statusControl?: ReactNode;
  lead?: ReactNode;
  footer?: ReactNode;
}) {
  const status: VettingStatus = vetted ? "vetted" : "unvetted";

  return (
    <article className={profileCardClass}>
      <div className="px-6 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          {avatar ??
            (photoUrl ? (
              <img
                src={photoUrl}
                alt=""
                className="h-[76px] w-[76px] shrink-0 rounded-full object-cover ring-2 ring-emerald-900/10"
              />
            ) : (
              <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-emerald-800 font-serif text-2xl font-medium text-amber-100 ring-2 ring-emerald-900/10">
                {profileInitials(name)}
              </span>
            ))}
          <div className="min-w-0">
            <h1 className="font-serif text-4xl font-medium tracking-tight text-slate-900">
              {name}
            </h1>
            {location ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-base text-slate-600">
                <MapPin className="h-4 w-4 text-emerald-800" />
                {location}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <VettingBadge status={status} />
              {guestpoint ? <GuestPointBadge /> : null}
              {firstRole ? <FirstRoleBadge /> : null}
            </div>
            {contact ? (
              <p className="mt-2 text-sm text-slate-500">{contact}</p>
            ) : null}
          </div>
        </div>

        {statusControl}

        {lead}

        <div className="mt-6 grid border-t border-emerald-950/10 sm:grid-cols-3 sm:divide-x sm:divide-emerald-950/10">
          <Stat label="Total experience" value={yearsLabel} />
          <Stat label="Largest property" value={roomsLabel} />
          <Stat label="Trust proof" value={trustLabel} />
        </div>

        <div className="mt-2 grid gap-6 border-t border-emerald-950/10 pt-6 sm:grid-cols-2">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-700">
              Open to
            </p>
            <TagList values={roles} />
          </div>
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-700">
              Preferred regions
            </p>
            <TagList values={regions} />
          </div>
        </div>

        {skills ? (
          skills
        ) : skillGroups && skillGroups.some((group) => group.values.length > 0) ? (
          <div className="mt-6 space-y-4 border-t border-emerald-950/10 pt-6">
            {skillGroups.map((group) =>
              group.values.length === 0 ? null : (
                <div key={group.label}>
                  <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-700">
                    {group.label}
                  </p>
                  <TagList values={group.values} />
                </div>
              ),
            )}
          </div>
        ) : null}

        <div className="mt-6 border-t border-emerald-950/10 pt-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
            Experience
          </p>
          {experiences.length === 0 ? (
            <p className="mt-3 text-base text-slate-600">No properties added yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {experiences.map((entry, index) => (
                <li
                  key={`${entry.name}-${index}`}
                  className="flex flex-col gap-2 rounded-xl border border-emerald-900/10 bg-emerald-50/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-lg font-semibold text-slate-900">{entry.name}</p>
                    <p className="text-base text-slate-600">{entry.role}</p>
                  </div>
                  <span className={quietPillClass}>{entry.meta}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {footer}
    </article>
  );
}
