"use server";

import { deleteReplacedVideo } from "@/lib/media/delete-replaced-video";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireSession } from "@/lib/auth/session";
import type {
  ActionResult,
  CrisisPrompt,
  ManagerTrustState,
  StripeIdentityStatus,
  UnmaskInboxItem,
  UnmaskStatus,
} from "@/lib/types";

function ownedStoragePath(userId: string, path: string) {
  const clean = path.trim().replace(/^\/+/, "");
  if (!clean || clean.includes("..") || clean.includes("\\")) return null;
  if (!clean.startsWith(`${userId}/`)) return null;
  return clean;
}

export async function getManagerTrustState(): Promise<
  ActionResult<ManagerTrustState>
> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const { data, error } = await session.supabase
    .from("manager_profiles")
    .select(
      "crisis_video_path, crisis_prompt_id, payg_doc_path, acic_police_doc_path, stripe_identity_status",
    )
    .eq("email", session.email)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: "Could not load verification status." };
  }

  return {
    ok: true,
    data: {
      crisisVideoPath: data.crisis_video_path,
      crisisPromptId: data.crisis_prompt_id,
      paygDocPath: data.payg_doc_path,
      acicPoliceDocPath: data.acic_police_doc_path,
      stripeIdentityStatus:
        (data.stripe_identity_status as StripeIdentityStatus) ?? "unverified",
    },
  };
}

export async function revealCrisisPrompt(): Promise<ActionResult<CrisisPrompt>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const active = await session.supabase
    .from("crisis_prompts")
    .select("id, title, scenario, sort_order")
    .eq("active", true);

  const fallback =
    active.error && /active/i.test(active.error.message)
      ? await session.supabase
          .from("crisis_prompts")
          .select("id, title, scenario, sort_order")
      : active;

  const { data, error } = fallback;

  if (error || !data || data.length === 0) {
    return { ok: false, error: "No crisis scenarios are available yet." };
  }

  const prompt = data[Math.floor(Math.random() * data.length)] as CrisisPrompt;
  return { ok: true, data: prompt };
}

export async function saveCrisisRecording(input: {
  promptId: string;
  path: string;
}): Promise<ActionResult<{ path: string }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const path = ownedStoragePath(session.userId, input.path);
  if (!path || !/\.(webm|mp4)$/i.test(path)) {
    return { ok: false, error: "The crisis video could not be stored." };
  }

  const current = await session.supabase
    .from("manager_profiles")
    .select("crisis_video_path")
    .eq("email", session.email)
    .maybeSingle();

  const { error } = await session.supabase
    .from("manager_profiles")
    .update({
      crisis_prompt_id: input.promptId,
      crisis_video_path: path,
      updated_at: new Date().toISOString(),
    })
    .eq("email", session.email);

  if (error) {
    console.error("Crisis video save failed:", error.message);
    return { ok: false, error: "The recording uploaded, but the profile did not update." };
  }

  if (current.data?.crisis_video_path && current.data.crisis_video_path !== path) {
    await deleteReplacedVideo(
      session.userId,
      "crisis-videos",
      current.data.crisis_video_path,
      path,
    );
  }

  return { ok: true, data: { path } };
}

export async function saveVerificationDocument(input: {
  kind: "payg" | "acic";
  path: string;
}): Promise<ActionResult<{ path: string }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const path = ownedStoragePath(session.userId, input.path);
  if (!path || !/\.(pdf|png|jpe?g)$/i.test(path)) {
    return { ok: false, error: "Upload a PDF or image from your own account." };
  }

  const column = input.kind === "payg" ? "payg_doc_path" : "acic_police_doc_path";
  const { error } = await session.supabase
    .from("manager_profiles")
    .update({
      [column]: path,
      updated_at: new Date().toISOString(),
    })
    .eq("email", session.email);

  if (error) {
    console.error("Verification document save failed:", error.message);
    return { ok: false, error: "The file uploaded, but the profile did not update." };
  }

  return { ok: true, data: { path } };
}

export async function listUnmaskRequests(): Promise<
  ActionResult<UnmaskInboxItem[]>
> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const { data: profile, error: profileError } = await session.supabase
    .from("manager_profiles")
    .select("id")
    .eq("email", session.email)
    .maybeSingle();

  if (profileError || !profile) {
    return { ok: false, error: "Finish your manager profile before reviewing requests." };
  }

  // Owner profiles are readable only by that owner. This read is limited to
  // requests already addressed to the signed-in manager, and returns motel
  // fields only.
  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    console.error("Unmask inbox admin client failed:", error);
    return { ok: false, error: "Could not load owner requests." };
  }

  const { data, error } = await admin
    .from("unmask_requests")
    .select(
      "id, role_offered, message, status, created_at, owner_profiles(motel_name, abn, suburb, state, room_count)",
    )
    .eq("manager_id", profile.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Unmask inbox failed:", error.message);
    return { ok: false, error: "Could not load owner requests." };
  }

  const items: UnmaskInboxItem[] = (data ?? []).map((row) => {
    const owner = Array.isArray(row.owner_profiles)
      ? row.owner_profiles[0]
      : row.owner_profiles;

    return {
      id: row.id,
      roleOffered: row.role_offered,
      message: row.message,
      status: row.status as UnmaskStatus,
      motelName: owner?.motel_name ?? "Motel owner",
      abn: owner?.abn ?? null,
      suburb: owner?.suburb ?? null,
      state: owner?.state ?? null,
      roomCount: owner?.room_count ?? null,
    };
  });

  return { ok: true, data: items };
}

export async function decideUnmaskRequest(input: {
  requestId: string;
  status: "approved" | "declined";
}): Promise<ActionResult<{ status: "approved" | "declined" }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  if (input.status !== "approved" && input.status !== "declined") {
    return { ok: false, error: "Choose approve or decline." };
  }

  const { error } = await session.supabase
    .from("unmask_requests")
    .update({
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.requestId);

  if (error) {
    console.error("Unmask decision failed:", error.message);
    return { ok: false, error: "Could not update that request." };
  }

  return { ok: true, data: { status: input.status } };
}
