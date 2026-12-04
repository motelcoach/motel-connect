export function publicAppOrigin() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  const local = !configured || /localhost|127\.0\.0\.1/.test(configured);
  if (configured && !local) return configured;
  if (typeof window !== "undefined") return window.location.origin;
  return configured || "http://localhost:3000";
}

export function managerShareUrl(profileId: string) {
  return `${publicAppOrigin()}/manager/${profileId}`;
}

export function makeShareSlug(fullName: string) {
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  const base = first.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "manager";
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
}
