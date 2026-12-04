import { redirect } from "next/navigation";
import { getPublicManager } from "@/lib/public-manager";

export default async function LegacyManagerSharePage({
  params,
}: {
  params: Promise<{ shareSlug: string }>;
}) {
  const { shareSlug } = await params;
  const card = await getPublicManager(shareSlug);
  redirect(`/manager/${card?.id ?? shareSlug}`);
}
