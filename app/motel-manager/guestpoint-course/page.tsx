import { redirect } from "next/navigation";

export default async function LegacyGuestpointCoursePage({
  searchParams,
}: {
  searchParams: Promise<{ enrolled?: string }>;
}) {
  const params = await searchParams;
  redirect(
    params.enrolled
      ? "/motel-manager/tests-and-courses/guestpoint-course?enrolled=1"
      : "/motel-manager/tests-and-courses/guestpoint-course",
  );
}
