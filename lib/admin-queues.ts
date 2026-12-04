import "server-only";
import { requireAdmin } from "@/lib/admin-access";
import type { AdminPreview, AdminQueues } from "@/lib/admin-types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const PREVIEW_SECONDS = 15 * 60;

async function signedPreview(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  bucket: "verification-docs" | "crisis-videos" | "interview-videos",
  path: string | null,
  label: string,
) {
  if (!path || path.includes("..") || path.includes("\\")) return null;
  const signed = await admin.storage.from(bucket).createSignedUrl(path, PREVIEW_SECONDS);
  if (signed.error || !signed.data?.signedUrl) return null;
  return { label, url: signed.data.signedUrl };
}

export async function loadAdminQueues(): Promise<AdminQueues | null> {
  const session = await requireAdmin();
  if (!session) return null;

  const admin = createSupabaseAdminClient();
  const [owners, profiles, responses, questions, prompts, software] = await Promise.all([
    admin
      .from("owner_profiles")
      .select(
        "id, full_name, email, motel_name, abn, suburb, state, room_count, kyb_status, council_rates_doc_path",
      )
      .or("kyb_status.eq.pending,council_rates_doc_path.not.is.null")
      .order("updated_at", { ascending: false }),
    admin
      .from("manager_profiles")
      .select(
        "id, full_name, email, location, payg_doc_path, acic_police_doc_path, crisis_video_path, payg_verified, acic_police_verified, vevo_verified, insurance_bondable",
      )
      .order("updated_at", { ascending: false }),
    admin
      .from("manager_interview_responses")
      .select("manager_id, video_path, question_snapshot"),
    admin
      .from("interview_questions")
      .select(
        "id, track, sort_order, category_label, question_text, prep_seconds, max_answer_seconds, active",
      )
      .order("track", { ascending: true })
      .order("sort_order", { ascending: true }),
    admin
      .from("crisis_prompts")
      .select("id, title, scenario, sort_order, active")
      .order("sort_order", { ascending: true }),
    admin
      .from("booking_software_requests")
      .select("id, name, requester_email")
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
  ]);

  if (owners.error) console.error("KYB queue failed:", owners.error.message);
  if (profiles.error) console.error("Manager audit queue failed:", profiles.error.message);
  if (questions.error) console.error("Question bank failed:", questions.error.message);

  const promptActiveReady = !prompts.error;
  const promptRows = promptActiveReady
    ? prompts.data ?? []
    : (
        await admin
          .from("crisis_prompts")
          .select("id, title, scenario, sort_order")
          .order("sort_order", { ascending: true })
      ).data ?? [];

  const responseByManager = new Map<string, { video_path: string; question_snapshot: string }[]>();
  for (const row of responses.data ?? []) {
    const list = responseByManager.get(row.manager_id) ?? [];
    list.push(row);
    responseByManager.set(row.manager_id, list);
  }

  const managerRows = (profiles.data ?? []).filter(
    (profile) =>
      profile.payg_doc_path ||
      profile.acic_police_doc_path ||
      profile.crisis_video_path ||
      responseByManager.has(profile.id),
  );

  const kyb = await Promise.all(
    (owners.data ?? []).map(async (owner) => ({
      id: owner.id,
      fullName: owner.full_name,
      email: owner.email,
      motelName: owner.motel_name,
      abn: owner.abn,
      suburb: owner.suburb,
      state: owner.state,
      roomCount: owner.room_count,
      kybStatus: owner.kyb_status,
      rates: await signedPreview(
        admin,
        "verification-docs",
        owner.council_rates_doc_path,
        "Council Rates Notice",
      ),
    })),
  );

  const managers = await Promise.all(
    managerRows.map(async (profile) => {
      const previews = (
        await Promise.all([
          signedPreview(admin, "verification-docs", profile.payg_doc_path, "ATO PAYG"),
          signedPreview(
            admin,
            "verification-docs",
            profile.acic_police_doc_path,
            "ACIC and VEVO",
          ),
          signedPreview(admin, "crisis-videos", profile.crisis_video_path, "Crisis video"),
          ...(responseByManager.get(profile.id) ?? []).slice(0, 3).map((clip, index) =>
            signedPreview(
              admin,
              "interview-videos",
              clip.video_path,
              clip.question_snapshot || `Interview ${index + 1}`,
            ),
          ),
        ])
      ).filter((item): item is AdminPreview => Boolean(item));

      return {
        id: profile.id,
        fullName: profile.full_name,
        email: profile.email,
        location: profile.location,
        paygVerified: Boolean(profile.payg_verified),
        acicVerified: Boolean(profile.acic_police_verified),
        vevoVerified: Boolean(profile.vevo_verified),
        bondable: Boolean(profile.insurance_bondable),
        previews,
      };
    }),
  );

  return {
    kyb,
    managers,
    questions: (questions.data ?? []).map((question) => ({
      id: question.id,
      track: question.track,
      sortOrder: question.sort_order,
      category: question.category_label,
      question: question.question_text,
      prepSeconds: question.prep_seconds,
      maxAnswerSeconds: question.max_answer_seconds,
      active: question.active,
    })),
    prompts: promptRows.map((prompt) => ({
      id: prompt.id,
      title: prompt.title,
      scenario: prompt.scenario,
      sortOrder: prompt.sort_order,
      active: "active" in prompt ? Boolean(prompt.active) : true,
    })),
    promptActiveReady,
    software: software.error
      ? []
      : (software.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          requesterEmail: row.requester_email,
        })),
  };
}
