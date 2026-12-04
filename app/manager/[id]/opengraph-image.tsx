import { ImageResponse } from "next/og";

export const dynamic = "force-dynamic";
import { getPublicManager } from "@/lib/public-manager";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const alt = "Motel Connect";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function photoType(path: string) {
  const lower = path.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const card = await getPublicManager(id);
  const named = Boolean(card?.isPublic && card.fullName);
  const title = named ? card?.fullName : "Australian Motel Talent Network";
  const detail = named
    ? [
        card?.roles.length ? `Open to ${card.roles.join(", ")}` : null,
        card?.location,
      ]
        .filter(Boolean)
        .join("  ·  ")
    : "Motel Connect";
  const badges = named
    ? [
        card?.vetted ? "Verified" : "New profile",
        card?.firstRole ? "First role" : null,
        card?.guestpoint ? "GuestPoint trained" : null,
      ].filter((item): item is string => Boolean(item))
    : [];

  let photo: string | null = null;
  if (named && card?.avatarPath) {
    try {
      const admin = createSupabaseAdminClient();
      const file = await admin.storage.from("profile-photos").download(card.avatarPath);
      if (file.data) {
        const bytes = Buffer.from(await file.data.arrayBuffer());
        photo = `data:${photoType(card.avatarPath)};base64,${bytes.toString("base64")}`;
      }
    } catch {
      photo = null;
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#ecfdf5",
          color: "#0f172a",
        }}
      >
        <div style={{ width: 28, height: "100%", background: "#065f46" }} />
        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            padding: "72px 80px",
            gap: 48,
          }}
        >
          {photo ? (
            <img
              src={photo}
              width={180}
              height={180}
              style={{
                width: 180,
                height: 180,
                borderRadius: 90,
                objectFit: "cover",
              }}
            />
          ) : null}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                fontSize: 28,
                letterSpacing: 2,
                color: "#065f46",
                fontWeight: 700,
              }}
            >
              MOTEL CONNECT
            </div>
            <div
              style={{
                marginTop: 28,
                fontSize: named ? 72 : 64,
                lineHeight: 1.05,
                fontWeight: 700,
                maxWidth: 820,
              }}
            >
              {title}
            </div>
            <div style={{ marginTop: 24, fontSize: 32, color: "#334155" }}>
              {detail || "Open to motel management roles"}
            </div>
            {badges.length > 0 ? (
              <div style={{ display: "flex", marginTop: 28, gap: 12 }}>
                {badges.map((badge) => (
                  <div
                    key={badge}
                    style={{
                      background: badge === "First role" ? "#fef3c7" : "#065f46",
                      color: badge === "First role" ? "#78350f" : "#fef3c7",
                      borderRadius: 999,
                      padding: "8px 18px",
                      fontSize: 22,
                      fontWeight: 700,
                    }}
                  >
                    {badge}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
