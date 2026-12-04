"use server";

import { loadCapabilityBenchmarks } from "@/lib/capability-benchmarks";
import { isFirstManagerRole } from "@/lib/first-role";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { contactUnlocked, requireOwner } from "@/lib/owner-access";
import type {
  ActionResult,
  InterviewPlayback,
  ManagerAuditTrail,
  ManagerExperienceEntry,
  StripeIdentityStatus,
} from "@/lib/types";

const SIGNED_URL_SECONDS = 60 * 60;

type ChapterSource = {
  chapter: number;
  category: string;
  question: string;
  recorded: boolean;
  bucket: "interview-videos" | "crisis-videos" | null;
  path: string | null;
};

function identityStatus(value: string | null | undefined): StripeIdentityStatus {
  if (value === "pending" || value === "verified") return value;
  return "unverified";
}

async function signedUrl(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  bucket: "interview-videos" | "crisis-videos",
  path: string | null,
) {
  if (!path) return null;
  const signed = await admin.storage.from(bucket).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (signed.error || !signed.data?.signedUrl) {
    console.error("Signed interview URL failed:", signed.error?.message);
    return null;
  }
  return signed.data.signedUrl;
}

async function loadInterviewChapters(
  managerId: string,
): Promise<
  ActionResult<{ managerName: string; locked: boolean; chapters: ChapterSource[] }>
> {
  const access = await requireOwner(managerId);
  if (!access.ok) return access;

  const { admin, owner } = access;
  const visibility = await contactUnlocked(admin, managerId, owner.id);
  if (!visibility.profile) {
    return { ok: false, error: "That manager could not be found." };
  }

  const [responses, crisisProfile] = await Promise.all([
    admin
      .from("manager_interview_responses")
      .select("question_id, question_snapshot, video_path, duration_seconds")
      .eq("manager_id", managerId),
    admin
      .from("manager_profiles")
      .select("crisis_video_path, crisis_prompt_id")
      .eq("id", managerId)
      .maybeSingle(),
  ]);

  if (responses.error || crisisProfile.error) {
    console.error(
      "Interview playback failed:",
      responses.error?.message ?? crisisProfile.error?.message,
    );
    return { ok: false, error: "Could not open the interview." };
  }

  const questionIds = (responses.data ?? []).map((row) => row.question_id);
  const questions = questionIds.length
    ? await admin
        .from("interview_questions")
        .select("id, category_label, sort_order, question_text")
        .in("id", questionIds)
    : { data: [], error: null };
  const questionById = new Map(
    (questions.data ?? []).map((question) => [question.id, question]),
  );

  let crisisPrompt: { title: string; scenario: string } | null = null;
  if (crisisProfile.data?.crisis_prompt_id) {
    const prompt = await admin
      .from("crisis_prompts")
      .select("title, scenario")
      .eq("id", crisisProfile.data.crisis_prompt_id)
      .maybeSingle();
    crisisPrompt = prompt.data;
  }

  const locked = !visibility.unlocked;
  const chapters: ChapterSource[] = [];
  const rows = [...(responses.data ?? [])].sort(
    (left, right) =>
      (questionById.get(left.question_id)?.sort_order ?? 0) -
      (questionById.get(right.question_id)?.sort_order ?? 0),
  );

  for (const row of rows) {
    const question = questionById.get(row.question_id);
    chapters.push({
      chapter: question?.sort_order ?? chapters.length + 1,
      category: question?.category_label ?? "Interview",
      question:
        row.question_snapshot || question?.question_text || "Interview question",
      recorded: Boolean(row.video_path),
      bucket: row.video_path ? "interview-videos" : null,
      path: row.video_path,
    });
  }

  if (crisisProfile.data?.crisis_video_path) {
    chapters.push({
      chapter: 4,
      category: crisisPrompt?.title ?? "Crisis response",
      question: crisisPrompt?.scenario ?? "Crisis scenario",
      recorded: true,
      bucket: "crisis-videos",
      path: crisisProfile.data.crisis_video_path,
    });
  }

  return {
    ok: true,
    data: {
      managerName: visibility.profile.full_name,
      locked,
      chapters,
    },
  };
}

export async function getManagerInterviewPlayback(
  managerId: string,
): Promise<ActionResult<InterviewPlayback>> {
  const loaded = await loadInterviewChapters(managerId);
  if (!loaded.ok) return loaded;

  return {
    ok: true,
    data: {
      managerName: loaded.data.managerName,
      locked: loaded.data.locked,
      chapters: loaded.data.chapters.map((chapter) => ({
        chapter: chapter.chapter,
        category: chapter.category,
        question: chapter.question,
        recorded: chapter.recorded,
        videoUrl: null,
      })),
    },
  };
}

export async function getInterviewChapterUrl(
  managerId: string,
  chapterIndex: number,
): Promise<ActionResult<{ videoUrl: string | null }>> {
  const loaded = await loadInterviewChapters(managerId);
  if (!loaded.ok) return loaded;

  const chapter = loaded.data.chapters[chapterIndex];
  if (!chapter?.path || !chapter.bucket || loaded.data.locked) {
    return { ok: true, data: { videoUrl: null } };
  }

  const admin = createSupabaseAdminClient();
  return {
    ok: true,
    data: { videoUrl: await signedUrl(admin, chapter.bucket, chapter.path) },
  };
}

export async function getManagerAuditTrail(
  managerId: string,
): Promise<ActionResult<ManagerAuditTrail>> {
  const access = await requireOwner(managerId);
  if (!access.ok) return access;

  const { admin } = access;
  const profile = await admin
    .from("manager_profiles")
    .select(
      "email, experience_entries, stripe_identity_status, payg_verified, acic_police_verified, vevo_verified, insurance_bondable, multi_division_passed, exp_reservations_pct, exp_housekeeping_pct, exp_maintenance_pct, exp_fb_pct",
    )
    .eq("id", managerId)
    .maybeSingle();

  if (profile.error || !profile.data) {
    return { ok: false, error: "Could not open the audit trail." };
  }

  const email = profile.data.email;
  const [references, tests] = await Promise.all([
    admin
      .from("manager_references")
      .select("status, abr_entity_matched, weight_multiplier")
      .eq("manager_email", email),
    admin
      .from("manager_pms_tests")
      .select("status, score")
      .eq("manager_email", email),
  ]);

  if (references.error || tests.error) {
    console.error(
      "Audit trail evidence failed:",
      references.error?.message ?? tests.error?.message,
    );
    return { ok: false, error: "Could not open the audit trail." };
  }

  const benchmarks = await loadCapabilityBenchmarks(admin, [managerId]);
  const confirmed = (references.data ?? []).filter(
    (row) => row.status === "confirmed",
  );
  const managerTests = tests.data ?? [];
  const passed = managerTests.filter((row) => row.status === "passed");
  const weight = confirmed.reduce(
    (highest, row) => Math.max(highest, Number(row.weight_multiplier) || 1),
    confirmed.length > 0 ? 1 : 1,
  );

  return {
    ok: true,
    data: {
      stripeIdentityStatus: identityStatus(profile.data.stripe_identity_status),
      paygVerified: Boolean(profile.data.payg_verified),
      vouchConfirmed: confirmed.length > 0,
      abrEntityMatched: confirmed.some((row) => row.abr_entity_matched),
      weightMultiplier: confirmed.length > 0 ? weight : 1,
      acicVerified: Boolean(profile.data.acic_police_verified),
      vevoVerified: Boolean(profile.data.vevo_verified),
      bondable: Boolean(profile.data.insurance_bondable),
      pmsPassed: passed.length > 0,
      bestPmsScore:
        managerTests.length > 0
          ? Math.max(...managerTests.map((row) => row.score ?? 0))
          : null,
      benchmarks: benchmarks.get(managerId) ?? [],
      multiDivisionPassed: Boolean(profile.data.multi_division_passed),
      firstRole: isFirstManagerRole(
        (profile.data.experience_entries as ManagerExperienceEntry[]) ?? [],
      ),
      reservationsPct: profile.data.exp_reservations_pct ?? 0,
      housekeepingPct: profile.data.exp_housekeeping_pct ?? 0,
      maintenancePct: profile.data.exp_maintenance_pct ?? 0,
      fbPct: profile.data.exp_fb_pct ?? 0,
    },
  };
}
