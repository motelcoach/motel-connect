"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-access";
import { requireSession } from "@/lib/auth/session";
import { capabilityBySlug } from "@/lib/capability-tests";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/types";

const SLUG_RE = /^[a-z0-9-]{3,64}$/;
const ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type CapabilityQuestionPublic = {
  id: string;
  sortOrder: number;
  questionText: string;
  options: string[];
};

export type CapabilityCard = {
  slug: string;
  title: string;
  description: string;
  timeLimitSeconds: number;
  questionCount: number;
  status: "not_started" | "in_progress" | "completed";
};

export type CapabilitySession = {
  slug: string;
  title: string;
  description: string;
  timeLimitSeconds: number;
  questionCount: number;
  status: "not_started" | "in_progress" | "completed";
  startedAt: string | null;
  questions: CapabilityQuestionPublic[];
};

export type CapabilityAdminQuestion = {
  id: string;
  sortOrder: number;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  active: boolean;
};

export type CapabilityAdminTest = {
  id: string;
  slug: string;
  title: string;
  timeLimitSeconds: number;
  questions: CapabilityAdminQuestion[];
};

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

function migrationError(message: string) {
  return /capability_tests|capability_questions|capability_attempts|schema cache|does not exist/i.test(
    message,
  )
    ? "Run migration 020_capability_tests.sql in Supabase, then try again."
    : null;
}

function asOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === "string" ? item : String(item ?? "")));
}

async function managerProfile(session: NonNullable<Awaited<ReturnType<typeof requireSession>>>) {
  const profile = await session.supabase
    .from("manager_profiles")
    .select("id")
    .eq("email", session.email)
    .maybeSingle();
  if (profile.error || !profile.data) return null;
  return profile.data.id as string;
}

function publicQuestion(row: {
  id: string;
  sort_order: number;
  question_text: string;
  options: unknown;
}): CapabilityQuestionPublic {
  return {
    id: row.id,
    sortOrder: row.sort_order,
    questionText: row.question_text.replace(/^Placeholder — /, ""),
    options: asOptions(row.options).slice(0, 4),
  };
}

export async function listCapabilityCards(): Promise<ActionResult<CapabilityCard[]>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  const managerId = await managerProfile(session);
  if (!managerId) {
    return { ok: false, error: "Finish your profile before starting a test." };
  }

  let admin: AdminClient;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false, error: "Supabase is not configured." };
  }

  const tests = await admin
    .from("capability_tests")
    .select("id, slug, title, short_description, time_limit_seconds, sort_order")
    .eq("active", true)
    .order("sort_order");

  if (tests.error) {
    return {
      ok: false,
      error: migrationError(tests.error.message) ?? "Could not load the tests.",
    };
  }

  const ids = (tests.data ?? []).map((row) => row.id);
  const [questions, attempts] = await Promise.all([
    ids.length
      ? admin
          .from("capability_questions")
          .select("test_id")
          .in("test_id", ids)
          .eq("active", true)
      : Promise.resolve({ data: [], error: null }),
    admin
      .from("capability_attempts")
      .select("test_id, status")
      .eq("manager_id", managerId),
  ]);

  if (questions.error || attempts.error) {
    const message = questions.error?.message ?? attempts.error?.message ?? "";
    return {
      ok: false,
      error: migrationError(message) ?? "Could not load the tests.",
    };
  }

  const counts = new Map<string, number>();
  for (const row of questions.data ?? []) {
    counts.set(row.test_id, (counts.get(row.test_id) ?? 0) + 1);
  }
  const statusByTest = new Map<string, "in_progress" | "completed">();
  for (const row of attempts.data ?? []) {
    if (row.status === "completed" || row.status === "in_progress") {
      statusByTest.set(row.test_id, row.status);
    }
  }

  return {
    ok: true,
    data: (tests.data ?? []).map((row) => ({
      slug: row.slug,
      title: row.title,
      description: row.short_description,
      timeLimitSeconds: row.time_limit_seconds,
      questionCount: counts.get(row.id) ?? 0,
      status: statusByTest.get(row.id) ?? "not_started",
    })),
  };
}

export async function getCapabilitySession(
  slug: string,
): Promise<ActionResult<CapabilitySession>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  if (!SLUG_RE.test(slug) || !capabilityBySlug(slug)) {
    return { ok: false, error: "That test could not be found." };
  }
  const managerId = await managerProfile(session);
  if (!managerId) {
    return { ok: false, error: "Finish your profile before starting a test." };
  }

  let admin: AdminClient;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false, error: "Supabase is not configured." };
  }

  const test = await admin
    .from("capability_tests")
    .select("id, slug, title, short_description, time_limit_seconds")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (test.error) {
    return {
      ok: false,
      error: migrationError(test.error.message) ?? "Could not open that test.",
    };
  }
  if (!test.data) return { ok: false, error: "That test could not be found." };

  const attempt = await admin
    .from("capability_attempts")
    .select("status, started_at")
    .eq("manager_id", managerId)
    .eq("test_id", test.data.id)
    .maybeSingle();

  if (attempt.error) {
    return {
      ok: false,
      error: migrationError(attempt.error.message) ?? "Could not open that test.",
    };
  }

  const status =
    attempt.data?.status === "completed" || attempt.data?.status === "in_progress"
      ? attempt.data.status
      : "not_started";

  let questions: CapabilityQuestionPublic[] = [];
  if (status === "in_progress") {
    const rows = await admin
      .from("capability_questions")
      .select("id, sort_order, question_text, options")
      .eq("test_id", test.data.id)
      .eq("active", true)
      .order("sort_order");
    if (rows.error) {
      return { ok: false, error: "Could not open that test." };
    }
    questions = (rows.data ?? []).map(publicQuestion);
  }

  const count = await admin
    .from("capability_questions")
    .select("id", { count: "exact", head: true })
    .eq("test_id", test.data.id)
    .eq("active", true);

  return {
    ok: true,
    data: {
      slug: test.data.slug,
      title: test.data.title,
      description: test.data.short_description,
      timeLimitSeconds: test.data.time_limit_seconds,
      questionCount: count.count ?? questions.length,
      status,
      startedAt: status === "in_progress" ? (attempt.data?.started_at ?? null) : null,
      questions,
    },
  };
}

export async function startCapabilityTest(
  slug: string,
): Promise<ActionResult<CapabilitySession>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  if (!SLUG_RE.test(slug)) return { ok: false, error: "That test could not be found." };
  const managerId = await managerProfile(session);
  if (!managerId) {
    return { ok: false, error: "Finish your profile before starting a test." };
  }

  let admin: AdminClient;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false, error: "Supabase is not configured." };
  }

  const test = await admin
    .from("capability_tests")
    .select("id, slug, title, short_description, time_limit_seconds")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();
  if (test.error) {
    return {
      ok: false,
      error: migrationError(test.error.message) ?? "Could not start that test.",
    };
  }
  if (!test.data) return { ok: false, error: "That test could not be found." };

  const existing = await admin
    .from("capability_attempts")
    .select("status, started_at")
    .eq("manager_id", managerId)
    .eq("test_id", test.data.id)
    .maybeSingle();
  if (existing.error) {
    return { ok: false, error: "Could not start that test." };
  }
  if (existing.data?.status === "completed") {
    return getCapabilitySession(slug);
  }

  let startedAt = existing.data?.started_at ?? null;
  if (!existing.data) {
    const inserted = await admin.from("capability_attempts").insert({
      manager_id: managerId,
      test_id: test.data.id,
      status: "in_progress",
    }).select("started_at").maybeSingle();
    if (inserted.error) {
      if (inserted.error.code !== "23505") {
        return {
          ok: false,
          error: migrationError(inserted.error.message) ?? "Could not start that test.",
        };
      }
    } else {
      startedAt = inserted.data?.started_at ?? new Date().toISOString();
    }
  }

  const questions = await admin
    .from("capability_questions")
    .select("id, sort_order, question_text, options")
    .eq("test_id", test.data.id)
    .eq("active", true)
    .order("sort_order");
  if (questions.error) return { ok: false, error: "Could not start that test." };
  if ((questions.data ?? []).length === 0) {
    return { ok: false, error: "This test has no questions yet." };
  }

  if (!startedAt) {
    const again = await admin
      .from("capability_attempts")
      .select("started_at, status")
      .eq("manager_id", managerId)
      .eq("test_id", test.data.id)
      .maybeSingle();
    if (again.data?.status === "completed") return getCapabilitySession(slug);
    startedAt = again.data?.started_at ?? new Date().toISOString();
  }

  return {
    ok: true,
    data: {
      slug: test.data.slug,
      title: test.data.title,
      description: test.data.short_description,
      timeLimitSeconds: test.data.time_limit_seconds,
      questionCount: questions.data?.length ?? 0,
      status: "in_progress",
      startedAt,
      questions: (questions.data ?? []).map(publicQuestion),
    },
  };
}

export async function submitCapabilityTest(
  slug: string,
  answers: Record<string, number>,
): Promise<ActionResult<{ status: "completed" }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  if (!SLUG_RE.test(slug)) return { ok: false, error: "That test could not be found." };
  const managerId = await managerProfile(session);
  if (!managerId) return { ok: false, error: "Finish your profile before submitting." };

  let admin: AdminClient;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false, error: "Supabase is not configured." };
  }

  const test = await admin
    .from("capability_tests")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (test.error || !test.data) {
    return { ok: false, error: "That test could not be found." };
  }

  const attempt = await admin
    .from("capability_attempts")
    .select("id, status, started_at")
    .eq("manager_id", managerId)
    .eq("test_id", test.data.id)
    .maybeSingle();
  if (attempt.error || !attempt.data) {
    return { ok: false, error: "Start the test before submitting." };
  }
  if (attempt.data.status === "completed") {
    return { ok: true, data: { status: "completed" } };
  }

  const questions = await admin
    .from("capability_questions")
    .select("id, correct_option_index")
    .eq("test_id", test.data.id)
    .eq("active", true);
  if (questions.error) return { ok: false, error: "Could not submit the test." };

  const rows = questions.data ?? [];
  let correct = 0;
  const stored: Record<string, number> = {};
  for (const question of rows) {
    const picked = answers[question.id];
    const index = Number.isInteger(picked) ? picked : -1;
    if (index >= 0 && index <= 3) stored[question.id] = index;
    if (index === question.correct_option_index) correct += 1;
  }
  const total = rows.length;
  const pct = total > 0 ? Math.round((correct / total) * 10000) / 100 : 0;
  const started = new Date(attempt.data.started_at).getTime();
  const duration = Math.max(0, Math.round((Date.now() - started) / 1000));

  const saved = await admin
    .from("capability_attempts")
    .update({
      status: "completed",
      submitted_at: new Date().toISOString(),
      duration_seconds: duration,
      answers: stored,
      correct_count: correct,
      total_questions: total,
      raw_score_pct: pct,
    })
    .eq("id", attempt.data.id)
    .eq("status", "in_progress");

  if (saved.error) return { ok: false, error: "Could not submit the test." };

  revalidatePath("/motel-manager/tests-and-courses");
  revalidatePath("/motel-manager/hub");
  revalidatePath("/motel-owner/browse");
  return { ok: true, data: { status: "completed" } };
}

export async function listCapabilityAdmin(): Promise<ActionResult<CapabilityAdminTest[]>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This desk is limited to admin emails." };

  let admin: AdminClient;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { ok: false, error: "Supabase is not configured." };
  }

  const tests = await admin
    .from("capability_tests")
    .select("id, slug, title, time_limit_seconds, sort_order")
    .order("sort_order");
  if (tests.error) {
    return {
      ok: false,
      error: migrationError(tests.error.message) ?? "Could not load the tests.",
    };
  }

  const questions = await admin
    .from("capability_questions")
    .select("id, test_id, sort_order, question_text, options, correct_option_index, active")
    .order("sort_order");
  if (questions.error) {
    return { ok: false, error: "Could not load the questions." };
  }

  return {
    ok: true,
    data: (tests.data ?? []).map((test) => ({
      id: test.id,
      slug: test.slug,
      title: test.title,
      timeLimitSeconds: test.time_limit_seconds,
      questions: (questions.data ?? [])
        .filter((row) => row.test_id === test.id)
        .map((row) => ({
          id: row.id,
          sortOrder: row.sort_order,
          questionText: row.question_text,
          options: asOptions(row.options),
          correctOptionIndex: row.correct_option_index,
          active: row.active,
        })),
    })),
  };
}

export async function saveCapabilityTimeLimit(
  testId: string,
  timeLimitSeconds: number,
): Promise<ActionResult<{ saved: true }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This desk is limited to admin emails." };
  if (!ID_RE.test(testId)) return { ok: false, error: "That test could not be found." };
  const seconds = Math.round(timeLimitSeconds);
  if (seconds < 60 || seconds > 7200) {
    return { ok: false, error: "Set a time limit between 1 and 120 minutes." };
  }

  const admin = createSupabaseAdminClient();
  const saved = await admin
    .from("capability_tests")
    .update({ time_limit_seconds: seconds })
    .eq("id", testId);
  if (saved.error) return { ok: false, error: "Could not save the time limit." };
  revalidatePath("/admin/verifications");
  return { ok: true, data: { saved: true } };
}

export async function saveCapabilityQuestion(input: {
  id?: string;
  testId: string;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
}): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This desk is limited to admin emails." };
  if (!ID_RE.test(input.testId)) return { ok: false, error: "That test could not be found." };
  const text = input.questionText.trim();
  const options = input.options.map((item) => item.trim());
  if (!text || options.length !== 4 || options.some((item) => !item)) {
    return { ok: false, error: "Each question needs wording and four answers." };
  }
  if (![0, 1, 2, 3].includes(input.correctOptionIndex)) {
    return { ok: false, error: "Choose which answer is correct." };
  }

  const admin = createSupabaseAdminClient();
  if (input.id) {
    if (!ID_RE.test(input.id)) return { ok: false, error: "That question could not be found." };
    const saved = await admin
      .from("capability_questions")
      .update({
        question_text: text,
        options,
        correct_option_index: input.correctOptionIndex,
        active: true,
      })
      .eq("id", input.id)
      .eq("test_id", input.testId);
    if (saved.error) return { ok: false, error: "Could not save that question." };
    revalidatePath("/admin/verifications");
    return { ok: true, data: { id: input.id } };
  }

  const existing = await admin
    .from("capability_questions")
    .select("sort_order")
    .eq("test_id", input.testId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const sortOrder = (existing.data?.[0]?.sort_order ?? 0) + 1;
  const inserted = await admin
    .from("capability_questions")
    .insert({
      test_id: input.testId,
      sort_order: sortOrder,
      question_text: text,
      options,
      correct_option_index: input.correctOptionIndex,
      active: true,
    })
    .select("id")
    .single();
  if (inserted.error || !inserted.data) {
    return { ok: false, error: "Could not add that question." };
  }
  revalidatePath("/admin/verifications");
  return { ok: true, data: { id: inserted.data.id } };
}

export async function reorderCapabilityQuestions(
  testId: string,
  questionIds: string[],
): Promise<ActionResult<{ saved: true }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This desk is limited to admin emails." };
  if (!ID_RE.test(testId) || questionIds.some((id) => !ID_RE.test(id))) {
    return { ok: false, error: "Those questions could not be reordered." };
  }
  const admin = createSupabaseAdminClient();
  for (let index = 0; index < questionIds.length; index += 1) {
    const saved = await admin
      .from("capability_questions")
      .update({ sort_order: index + 1 })
      .eq("id", questionIds[index])
      .eq("test_id", testId);
    if (saved.error) return { ok: false, error: "Could not reorder the questions." };
  }
  revalidatePath("/admin/verifications");
  return { ok: true, data: { saved: true } };
}

export async function deleteCapabilityQuestion(
  questionId: string,
): Promise<ActionResult<{ saved: true }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This desk is limited to admin emails." };
  if (!ID_RE.test(questionId)) return { ok: false, error: "That question could not be found." };
  const admin = createSupabaseAdminClient();
  const removed = await admin.from("capability_questions").delete().eq("id", questionId);
  if (removed.error) return { ok: false, error: "Could not remove that question." };
  revalidatePath("/admin/verifications");
  return { ok: true, data: { saved: true } };
}

export async function resetCapabilityAttempt(
  testId: string,
  managerEmail: string,
): Promise<ActionResult<{ saved: true }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This desk is limited to admin emails." };
  if (!ID_RE.test(testId)) return { ok: false, error: "That test could not be found." };
  const email = managerEmail.trim().toLowerCase();
  if (!email.includes("@")) return { ok: false, error: "Enter the manager's email." };

  const admin = createSupabaseAdminClient();
  const profile = await admin
    .from("manager_profiles")
    .select("id")
    .ilike("email", email)
    .maybeSingle();
  if (profile.error || !profile.data) {
    return { ok: false, error: "No manager profile uses that email." };
  }
  const removed = await admin
    .from("capability_attempts")
    .delete()
    .eq("manager_id", profile.data.id)
    .eq("test_id", testId);
  if (removed.error) return { ok: false, error: "Could not reset that attempt." };
  revalidatePath("/motel-manager/tests-and-courses");
  return { ok: true, data: { saved: true } };
}
