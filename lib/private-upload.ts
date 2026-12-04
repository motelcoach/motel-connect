import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export async function uploadPrivateFile(
  bucket:
    | "verification-docs"
    | "crisis-videos"
    | "interview-videos"
    | "profile-photos",
  file: Blob,
  filename: string,
) {
  const supabase = createSupabaseBrowserClient();
  const { data, error: userError } = await supabase.auth.getUser();
  const userId = data.user?.id;

  if (userError || !userId) {
    throw new Error("Sign in again before uploading.");
  }

  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${userId}/${safeName}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });

  if (error && !/already exists/i.test(error.message)) {
    throw new Error(error.message);
  }

  return path;
}
