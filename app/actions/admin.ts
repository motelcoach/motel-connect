"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-access";
import { PROFILE_ID_RE } from "@/lib/owner-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/types";

const AUDIT_FIELDS = new Set([
  "payg_verified",
  "acic_police_verified",
  "vevo_verified",
  "insurance_bondable",
]);

function refresh() {
  revalidatePath("/admin/verifications");
}

export async function setOwnerKybStatus(input: {
  ownerId: string;
  status: "verified" | "unverified";
}): Promise<ActionResult<{ status: string }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This review desk is limited to admins." };
  if (!PROFILE_ID_RE.test(input.ownerId)) {
    return { ok: false, error: "That owner could not be found." };
  }
  if (input.status !== "verified" && input.status !== "unverified") {
    return { ok: false, error: "Choose verify or reset." };
  }

  const admin = createSupabaseAdminClient();
  const saved = await admin
    .from("owner_profiles")
    .update({
      kyb_status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.ownerId);

  if (saved.error) {
    console.error("KYB review failed:", saved.error.message);
    return { ok: false, error: "Could not update KYB." };
  }

  refresh();
  return { ok: true, data: { status: input.status } };
}

export async function setManagerAuditFlag(input: {
  managerId: string;
  field:
    | "payg_verified"
    | "acic_police_verified"
    | "vevo_verified"
    | "insurance_bondable";
  value: boolean;
}): Promise<ActionResult<{ value: boolean }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This review desk is limited to admins." };
  if (!PROFILE_ID_RE.test(input.managerId) || !AUDIT_FIELDS.has(input.field)) {
    return { ok: false, error: "That audit flag could not be updated." };
  }

  const admin = createSupabaseAdminClient();
  const saved = await admin
    .from("manager_profiles")
    .update({
      [input.field]: input.value,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.managerId);

  if (saved.error) {
    console.error("Audit flag failed:", saved.error.message);
    return { ok: false, error: "Could not update that badge." };
  }

  refresh();
  return { ok: true, data: { value: input.value } };
}

export async function saveInterviewQuestion(input: {
  id: string;
  category: string;
  question: string;
  prepSeconds: number;
  maxAnswerSeconds: number;
  active: boolean;
}): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This review desk is limited to admins." };
  if (!PROFILE_ID_RE.test(input.id)) {
    return { ok: false, error: "That question could not be found." };
  }

  const category = input.category.trim();
  const question = input.question.trim();
  const prepSeconds = Number(input.prepSeconds);
  const maxAnswerSeconds = Number(input.maxAnswerSeconds);
  if (!category || !question) {
    return { ok: false, error: "Category and question are required." };
  }
  if (
    !Number.isInteger(prepSeconds) ||
    prepSeconds < 5 ||
    prepSeconds > 120 ||
    !Number.isInteger(maxAnswerSeconds) ||
    maxAnswerSeconds < 15 ||
    maxAnswerSeconds > 180
  ) {
    return { ok: false, error: "Check the prep and answer times." };
  }

  const admin = createSupabaseAdminClient();
  const saved = await admin
    .from("interview_questions")
    .update({
      category_label: category,
      question_text: question,
      prep_seconds: prepSeconds,
      max_answer_seconds: maxAnswerSeconds,
      active: input.active,
    })
    .eq("id", input.id);

  if (saved.error) {
    console.error("Question save failed:", saved.error.message);
    return { ok: false, error: "Could not save that question." };
  }

  refresh();
  return { ok: true, data: { id: input.id } };
}

export async function saveCrisisPrompt(input: {
  id: string;
  title: string;
  scenario: string;
  active: boolean;
}): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This review desk is limited to admins." };
  if (!PROFILE_ID_RE.test(input.id)) {
    return { ok: false, error: "That scenario could not be found." };
  }

  const title = input.title.trim();
  const scenario = input.scenario.trim();
  if (!title || !scenario) {
    return { ok: false, error: "Title and scenario are required." };
  }

  const admin = createSupabaseAdminClient();
  const saved = await admin
    .from("crisis_prompts")
    .update({
      title,
      scenario,
      active: input.active,
    })
    .eq("id", input.id);

  if (saved.error && /active/i.test(saved.error.message)) {
    const fallback = await admin
      .from("crisis_prompts")
      .update({ title, scenario })
      .eq("id", input.id);
    if (fallback.error) {
      return {
        ok: false,
        error: "Run 011_crisis_prompt_active.sql, then save again.",
      };
    }
    refresh();
    return { ok: true, data: { id: input.id } };
  }

  if (saved.error) {
    console.error("Crisis prompt save failed:", saved.error.message);
    return { ok: false, error: "Could not save that scenario." };
  }

  refresh();
  return { ok: true, data: { id: input.id } };
}
