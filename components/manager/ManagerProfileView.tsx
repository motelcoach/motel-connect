import { ManagerShell } from "@/components/manager/ManagerShell";
import { ManagerSkillsEditor } from "@/components/manager/ManagerSkillsEditor";
import { ProfilePhotoField } from "@/components/manager/ProfilePhotoField";
import { ProfilePreferences } from "@/components/manager/ProfilePreferences";
import { ShareProfileLink } from "@/components/manager/ShareProfileLink";
import { WorkStatusControl } from "@/components/manager/WorkStatusControl";
import { ProfileResume } from "@/components/shared/ProfileResume";
import { totalCalendarYears } from "@/lib/experience-years";
import {
  experienceYearsLabel,
  largestPropertyLabel,
  trustProofLabel,
  visibleTags,
} from "@/lib/profile-display";
import { isAbnReady, residenceNeedFromProfile } from "@/lib/recruitment";
import type { ManagerMatching, ManagerProfile, ManagerProgress } from "@/lib/types";

export function ManagerProfileView({
  profile,
  progress,
  avatarUrl,
  approvedSoftware,
  matching,
  canGoLive,
}: {
  profile: ManagerProfile;
  progress: ManagerProgress | null;
  avatarUrl: string | null;
  approvedSoftware: string[];
  matching: ManagerMatching | null;
  canGoLive: boolean;
}) {
  const entries = profile.experience_entries ?? [];
  const years = totalCalendarYears(entries) || profile.years_experience;
  const largest = Math.max(
    profile.rooms_managed ?? 0,
    ...entries.map((entry) => entry.rooms || 0),
  );
  const roles = [
    profile.seeking_permanent ? "Permanent" : null,
    profile.seeking_couple ? "Couple" : null,
    profile.seeking_relief ? "Relief" : null,
  ].filter((role): role is string => Boolean(role));

  return (
    <ManagerShell title="Profile">
      <ProfileResume
        name={profile.full_name}
        location={profile.location}
        avatar={
          <ProfilePhotoField
            lockup
            name={profile.full_name}
            initialUrl={avatarUrl}
          />
        }
        vetted={progress?.vettingStatus === "vetted"}
        firstRole={progress?.firstRole ?? false}
        guestpoint={Boolean(profile.guestpoint_badge)}
        contact={[profile.email, profile.phone].filter(Boolean).join(" · ")}
        statusControl={
          <WorkStatusControl initialStatus={progress?.matchingStatus ?? null} />
        }
        lead={
          <ProfilePreferences
            email={profile.email}
            status={matching?.status ?? progress?.matchingStatus ?? "paused"}
            canGoLive={canGoLive}
            locations={matching?.preferred_locations.join(", ") ?? ""}
            notes={matching?.notes ?? ""}
            australiaWide={profile.open_australia_wide === true}
            states={profile.preferred_states ?? []}
            recruitment={{
              residence: residenceNeedFromProfile({
                liveIn: profile.live_in_required,
                minBedrooms: profile.min_bedrooms_needed,
              }),
              abnReady: isAbnReady(profile.abn_work_ready ?? "")
                ? profile.abn_work_ready ?? "yes_have_abn"
                : "yes_have_abn",
              channels: profile.channel_managers_known ?? [],
              handsOnCleaning: profile.comfortable_hands_on_cleaning ?? true,
              cooking: profile.comfortable_cooking_fb ?? false,
            }}
          />
        }
        yearsLabel={experienceYearsLabel(years)}
        roomsLabel={largestPropertyLabel(largest)}
        trustLabel={trustProofLabel({
          confirmedReferences: progress?.confirmedReferences ?? 0,
          introReady: Boolean(
            progress?.interviewCompleted || (progress?.interviewResponseCount ?? 0) > 0,
          ),
        })}
        roles={roles}
        regions={
          profile.open_australia_wide
            ? ["Australia-wide"]
            : visibleTags(profile.preferred_states ?? [])
        }
        experiences={entries.map((entry) => ({
          name: entry.motel_name,
          role: entry.role,
          meta: `${entry.rooms} rooms · ${entry.duration}`,
        }))}
        skills={
          <ManagerSkillsEditor
            knownSystems={profile.pms_systems ?? []}
            knownChannels={profile.channel_managers_known ?? []}
            knownComputer={profile.computer_skills ?? []}
            knownMarketing={profile.marketing_skills ?? []}
            approvedSoftware={approvedSoftware}
          />
        }
        footer={
          <ShareProfileLink
            embedded
            shareSlug={profile.id}
            isPublic={profile.visibility === "public"}
          />
        }
      />
    </ManagerShell>
  );
}
