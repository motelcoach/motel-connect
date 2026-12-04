import { redirect } from "next/navigation";
import { isAcquisitionCode } from "@/lib/auth/acquisition";

type ApplyPageProps = {
  searchParams: Promise<{ code?: string }>;
};

export default async function ApplyPage({ searchParams }: ApplyPageProps) {
  const params = await searchParams;
  const code = params.code?.trim() ?? "";
  if (isAcquisitionCode(code)) {
    redirect(`/motel-manager?code=${encodeURIComponent(code)}`);
  }
  redirect("/motel-manager");
}
