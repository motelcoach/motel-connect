"use server";

import { isFirstManagerRole } from "@/lib/first-role";
import { deleteReplacedVideo } from "@/lib/media/delete-replaced-video";
import { requireSession } from "@/lib/auth/session";
import type {
  ActionResult,
  InterviewAnswer,
  InterviewPlan,
  InterviewQuestion,
  InterviewTrack,
  ManagerExperienceEntry,
} from "@/lib/types";

function ownedStoragePath(userId: string, path: string) {
  const clean = path.trim().replace(/^\/+/, "");
  if (!clean || clean.includes("..") || clean.includes("\\")) return null;
  if (!clean.startsWith(`${userId}/`)) return null;
  return clean;
}

const ANSWER_COLUMNS =
  "id, question_id, question_snapshot, video_path, duration_seconds, retake_used, recorded_at";

const BOOKING_QUESTION = {
  category_label: "No Booking in the System.",
  question_text:
    "A booking has called from Booking.com to say they would like to check-in an hour early but you can't find their booking anywhere in your system and you are fully booked. What are your next steps?",
  prep_seconds: 20,
  max_answer_seconds: 90,
};

const DIRTY_ROOM_QUESTION = {
  category_label: "Dirty Room. Late Arrival.",
  question_text:
    "A guest is at the desk after midnight. The room they booked is not ready, and they are upset. What do you say, and what do you do in the next few minutes?",
  prep_seconds: 20,
  max_answer_seconds: 90,
};

const SCENARIO_BY_ID: Record<string, typeof BOOKING_QUESTION> = {
  "c1d0a001-0000-4000-8000-000000000001": BOOKING_QUESTION,
  "c1d0a002-0000-4000-8000-000000000001": BOOKING_QUESTION,
  "c1d0a001-0000-4000-8000-000000000002": DIRTY_ROOM_QUESTION,
  "c1d0a002-0000-4000-8000-000000000002": DIRTY_ROOM_QUESTION,
};

function presentQuestion<
  T extends {
    id: string;
    category_label?: string;
    question_text: string;
    prep_seconds?: number;
    max_answer_seconds: number;
  },
>(question: T): T {
  const scenario = SCENARIO_BY_ID[question.id];
  if (!scenario) return question;
  return { ...question, ...scenario };
}

export async function getInterviewPlan(): Promise<ActionResult<InterviewPlan>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const { data: profile, error: profileError } = await session.supabase
    .from("manager_profiles")
    .select("id, experience_entries, crisis_video_path")
    .eq("email", session.email)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      ok: false,
      error: "Finish your manager profile before the interview.",
    };
  }

  const firstRole = isFirstManagerRole(
    (profile.experience_entries as ManagerExperienceEntry[]) ?? [],
  );
  const track: InterviewTrack = firstRole ? "first_role" : "experienced";

  const [questionsResult, responsesResult, directoryResult] = await Promise.all([
    session.supabase
      .from("interview_questions")
      .select(
        "id, track, sort_order, category_label, question_text, prep_seconds, max_answer_seconds, allow_retake",
      )
      .eq("track", track)
      .eq("active", true)
      .order("sort_order", { ascending: true }),
    session.supabase
      .from("manager_interview_responses")
      .select(ANSWER_COLUMNS)
      .eq("manager_id", profile.id),
    session.supabase
      .from("owner_manager_directory")
      .select("interview_response_count, interview_completed")
      .eq("id", profile.id)
      .maybeSingle(),
  ]);

  if (questionsResult.error || !questionsResult.data?.length) {
    return { ok: false, error: "Interview questions are not available yet." };
  }

  if (responsesResult.error) {
    console.error("Interview responses failed:", responsesResult.error.message);
    return { ok: false, error: "Could not load your interview answers." };
  }

  const answers = new Map(
    ((responsesResult.data ?? []) as InterviewAnswer[]).map((answer) => [
      answer.question_id,
      answer,
    ]),
  );

  return {
    ok: true,
    data: {
      track,
      firstRole,
      crisisVideoRecorded: Boolean(profile.crisis_video_path),
      interviewResponseCount:
        directoryResult.data?.interview_response_count ??
        answers.size + (profile.crisis_video_path ? 1 : 0),
      interviewCompleted: Boolean(directoryResult.data?.interview_completed),
      questions: (questionsResult.data as InterviewQuestion[])
        .slice(0, 2)
        .map((question) => ({
          ...presentQuestion(question),
          response: answers.get(question.id) ?? null,
        })),
    },
  };
}

export async function saveInterviewResponse(input: {
  questionId: string;
  path: string;
  durationSeconds: number;
}): Promise<ActionResult<InterviewAnswer>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const path = ownedStoragePath(session.userId, input.path);
  if (!path || !/\.(webm|mp4)$/i.test(path)) {
    return { ok: false, error: "The interview video could not be stored." };
  }

  const { data: profile, error: profileError } = await session.supabase
    .from("manager_profiles")
    .select("id, experience_entries")
    .eq("email", session.email)
    .maybeSingle();

  if (profileError || !profile) {
    return { ok: false, error: "Finish your manager profile before the interview." };
  }

  const track: InterviewTrack = isFirstManagerRole(
    (profile.experience_entries as ManagerExperienceEntry[]) ?? [],
  )
    ? "first_role"
    : "experienced";

  const { data: question, error: questionError } = await session.supabase
    .from("interview_questions")
    .select("id, question_text, max_answer_seconds")
    .eq("id", input.questionId)
    .eq("track", track)
    .eq("active", true)
    .maybeSingle();

  if (questionError || !question) {
    return { ok: false, error: "That interview question is not on your track." };
  }

  const presented = presentQuestion(question);
  const duration = Math.round(Number(input.durationSeconds));
  if (!Number.isInteger(duration) || duration < 1 || duration > presented.max_answer_seconds) {
    return { ok: false, error: "That answer is outside the allowed recording length." };
  }

  const existing = await session.supabase
    .from("manager_interview_responses")
    .select("id, retake_used, video_path")
    .eq("manager_id", profile.id)
    .eq("question_id", question.id)
    .maybeSingle();

  if (existing.error) {
    console.error("Interview lookup failed:", existing.error.message);
    return { ok: false, error: "Could not save this answer." };
  }

  if (existing.data?.retake_used) {
    return { ok: false, error: "This answer can no longer be replaced." };
  }

  const saved = existing.data
    ? await session.supabase
        .from("manager_interview_responses")
        .update({
          video_path: path,
          duration_seconds: duration,
        })
        .eq("id", existing.data.id)
        .select(ANSWER_COLUMNS)
        .single()
    : await session.supabase
        .from("manager_interview_responses")
        .insert({
          manager_id: profile.id,
          question_id: question.id,
          question_snapshot: presented.question_text,
          video_path: path,
          duration_seconds: duration,
          retake_used: false,
        })
        .select(ANSWER_COLUMNS)
        .single();

  if (saved.error || !saved.data) {
    console.error("Interview save failed:", saved.error?.message);
    return {
      ok: false,
      error: /no longer be replaced|does not allow a retake/i.test(
        saved.error?.message ?? "",
      )
        ? "This answer can no longer be replaced."
        : "Could not save this answer.",
    };
  }

  if (existing.data?.video_path && existing.data.video_path !== path) {
    await deleteReplacedVideo(
      session.userId,
      "interview-videos",
      existing.data.video_path,
      path,
    );
  }

  return { ok: true, data: saved.data as InterviewAnswer };
}
