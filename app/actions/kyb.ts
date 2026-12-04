"use server";

import { digitsOnly, isValidAbn } from "@/lib/abr";
import {
  DEFAULT_PROPERTY,
  isAccommodationType,
  isCleaning,
  isMaintenance,
  isPets,
  isRestaurant,
  type PropertyDefaults,
} from "@/lib/recruitment";
import { siteOrigin } from "@/lib/auth/magic-link";
import { requireSession } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  ActionResult,
  KybStatus,
  OwnerKyb,
  PlacementStatus,
  StripeIdentityStatus,
} from "@/lib/types";

const STATES = new Set(["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA"]);

function asStatus(value: string | null | undefined): KybStatus {
  if (value === "pending" || value === "verified") return value;
  return "unverified";
}

function asIdentity(value: string | null | undefined): StripeIdentityStatus {
  if (value === "pending" || value === "verified") return value;
  return "unverified";
}

const PROPERTY_COLUMNS =
  "accommodation_type, primary_pms, channel_manager, reception_hours, cleaning_expectations, maintenance_expectations, pets_allowed, restaurant_tasks";

function propertyFromRow(row: Record<string, unknown> | null): PropertyDefaults {
  if (!row) return { ...DEFAULT_PROPERTY };
  const accommodation = String(row.accommodation_type ?? "");
  const cleaning = String(row.cleaning_expectations ?? "");
  const maintenance = String(row.maintenance_expectations ?? "");
  const pets = String(row.pets_allowed ?? "");
  const restaurant = String(row.restaurant_tasks ?? "");
  return {
    roomCount:
      row.room_count === null || row.room_count === undefined
        ? ""
        : String(row.room_count),
    accommodationType: isAccommodationType(accommodation)
      ? accommodation
      : DEFAULT_PROPERTY.accommodationType,
    primaryPms: String(row.primary_pms ?? ""),
    channelManager: String(row.channel_manager ?? ""),
    receptionHours: String(row.reception_hours ?? ""),
    cleaning: isCleaning(cleaning) ? cleaning : DEFAULT_PROPERTY.cleaning,
    maintenance: isMaintenance(maintenance)
      ? maintenance
      : DEFAULT_PROPERTY.maintenance,
    pets: isPets(pets) ? pets : DEFAULT_PROPERTY.pets,
    restaurant: isRestaurant(restaurant) ? restaurant : DEFAULT_PROPERTY.restaurant,
  };
}

function ownedPath(userId: string, path: string) {
  const clean = path.trim().replace(/^\/+/, "");
  if (!clean || clean.includes("..") || clean.includes("\\")) return null;
  if (!clean.startsWith(`${userId}/`)) return null;
  return clean;
}

export async function getOwnerKyb(): Promise<ActionResult<OwnerKyb | null>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const selected = await session.supabase
    .from("owner_profiles")
    .select(
      `full_name, email, motel_name, abn, suburb, state, room_count, kyb_status, stripe_identity_status, council_rates_doc_path, ${PROPERTY_COLUMNS}`,
    )
    .eq("user_id", session.userId)
    .maybeSingle();

  const missingSpecs =
    selected.error &&
    /accommodation_type|primary_pms|channel_manager|reception_hours|cleaning_expectations|schema cache/i.test(
      selected.error.message,
    );
  const fallback = missingSpecs
    ? await session.supabase
        .from("owner_profiles")
        .select(
          "full_name, email, motel_name, abn, suburb, state, room_count, kyb_status, stripe_identity_status, council_rates_doc_path",
        )
        .eq("user_id", session.userId)
        .maybeSingle()
    : null;
  const data = missingSpecs ? fallback?.data : selected.data;
  const error = missingSpecs ? fallback?.error : selected.error;

  if (error) {
    console.error("Owner KYB read failed:", error.message);
    return { ok: false, error: "Could not load your motel profile." };
  }

  const property = propertyFromRow(data as Record<string, unknown> | null);
  if (!data) {
    return {
      ok: true,
      data: {
        fullName: "",
        email: session.email,
        motelName: "",
        abn: "",
        suburb: "",
        state: "",
        ...property,
        kybStatus: "unverified",
        stripeIdentityStatus: "unverified",
        councilRatesSaved: false,
      },
    };
  }

  return {
    ok: true,
    data: {
      fullName: data.full_name,
      email: session.email,
      motelName: data.motel_name,
      abn: data.abn ?? "",
      suburb: data.suburb ?? "",
      state: data.state ?? "",
      ...property,
      roomCount: data.room_count === null ? "" : String(data.room_count),
      kybStatus: asStatus(data.kyb_status),
      stripeIdentityStatus: asIdentity(data.stripe_identity_status),
      councilRatesSaved: Boolean(data.council_rates_doc_path),
    },
  };
}

export async function saveOwnerKyb(input: {
  fullName: string;
  motelName: string;
  abn: string;
  suburb: string;
  state: string;
  roomCount: string;
  accommodationType?: string;
  primaryPms?: string;
  channelManager?: string;
  receptionHours?: string;
  cleaning?: string;
  maintenance?: string;
  pets?: string;
  restaurant?: string;
}): Promise<ActionResult<OwnerKyb>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const fullName = input.fullName.trim();
  const motelName = input.motelName.trim();
  const suburb = input.suburb.trim();
  const state = input.state.trim().toUpperCase();
  const abn = digitsOnly(input.abn);
  const roomCount = Number(input.roomCount);

  if (!fullName || !motelName || !suburb) {
    return { ok: false, error: "Name, motel, and suburb are required." };
  }
  if (!STATES.has(state)) {
    return { ok: false, error: "Choose an Australian state or territory." };
  }
  if (!isValidAbn(abn)) {
    return { ok: false, error: "Enter a valid 11-digit ABN." };
  }
  if (!Number.isInteger(roomCount) || roomCount < 0) {
    return { ok: false, error: "Enter the number of rooms." };
  }

  const existing = await session.supabase
    .from("owner_profiles")
    .select("id, kyb_status, stripe_identity_status, council_rates_doc_path")
    .eq("user_id", session.userId)
    .maybeSingle();

  if (existing.error) {
    console.error("Owner KYB lookup failed:", existing.error.message);
    return { ok: false, error: "Could not save the motel profile." };
  }

  const property = {
    accommodation_type: isAccommodationType(input.accommodationType ?? "")
      ? input.accommodationType
      : DEFAULT_PROPERTY.accommodationType,
    primary_pms: input.primaryPms?.trim() || null,
    channel_manager: input.channelManager?.trim() || null,
    reception_hours: input.receptionHours?.trim() || null,
    cleaning_expectations: isCleaning(input.cleaning ?? "")
      ? input.cleaning
      : DEFAULT_PROPERTY.cleaning,
    maintenance_expectations: isMaintenance(input.maintenance ?? "")
      ? input.maintenance
      : DEFAULT_PROPERTY.maintenance,
    pets_allowed: isPets(input.pets ?? "") ? input.pets : DEFAULT_PROPERTY.pets,
    restaurant_tasks: isRestaurant(input.restaurant ?? "")
      ? input.restaurant
      : DEFAULT_PROPERTY.restaurant,
  };

  const row = {
    email: session.email,
    full_name: fullName,
    motel_name: motelName,
    abn,
    suburb,
    state,
    room_count: roomCount,
    ...property,
    updated_at: new Date().toISOString(),
  };

  const saved = existing.data
    ? await session.supabase
        .from("owner_profiles")
        .update(row)
        .eq("id", existing.data.id)
        .select(
          `full_name, motel_name, abn, suburb, state, room_count, kyb_status, stripe_identity_status, council_rates_doc_path, ${PROPERTY_COLUMNS}`,
        )
        .single()
    : await session.supabase
        .from("owner_profiles")
        .insert({
          ...row,
          user_id: session.userId,
          kyb_status: "unverified",
          stripe_identity_status: "unverified",
        })
        .select(
          `full_name, motel_name, abn, suburb, state, room_count, kyb_status, stripe_identity_status, council_rates_doc_path, ${PROPERTY_COLUMNS}`,
        )
        .single();

  if (
    saved.error &&
    /accommodation_type|primary_pms|cleaning_expectations|schema cache/i.test(
      saved.error.message,
    )
  ) {
    return {
      ok: false,
      error:
        "Run migration 016_motel_recruitment_specs.sql in Supabase, then save again.",
    };
  }

  if (saved.error || !saved.data) {
    console.error("Owner KYB save failed:", saved.error?.message);
    return { ok: false, error: "Could not save the motel profile." };
  }

  const savedProperty = propertyFromRow(saved.data as Record<string, unknown>);
  return {
    ok: true,
    data: {
      fullName: saved.data.full_name,
      email: session.email,
      motelName: saved.data.motel_name,
      abn: saved.data.abn ?? "",
      suburb: saved.data.suburb ?? "",
      state: saved.data.state ?? "",
      ...savedProperty,
      roomCount:
        saved.data.room_count === null ? "" : String(saved.data.room_count),
      kybStatus: asStatus(saved.data.kyb_status),
      stripeIdentityStatus: asIdentity(saved.data.stripe_identity_status),
      councilRatesSaved: Boolean(saved.data.council_rates_doc_path),
    },
  };
}

export async function saveCouncilRates(input: {
  path: string;
}): Promise<ActionResult<{ kybStatus: KybStatus }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const path = ownedPath(session.userId, input.path);
  if (!path) return { ok: false, error: "The rates notice could not be stored." };

  const existing = await session.supabase
    .from("owner_profiles")
    .select("id, kyb_status")
    .eq("user_id", session.userId)
    .maybeSingle();

  if (existing.error || !existing.data) {
    return { ok: false, error: "Save the motel details before uploading." };
  }

  const kybStatus: KybStatus =
    existing.data.kyb_status === "verified" ? "verified" : "pending";

  const saved = await session.supabase
    .from("owner_profiles")
    .update({
      council_rates_doc_path: path,
      kyb_status: kybStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.data.id);

  if (saved.error) {
    console.error("Council rates save failed:", saved.error.message);
    return { ok: false, error: "The rates notice could not be saved." };
  }

  return { ok: true, data: { kybStatus } };
}

export async function startOwnerStripeIdentity(): Promise<
  | { ok: true; url: string }
  | { ok: false; error: string; unconfigured?: boolean }
> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret) {
    return {
      ok: false,
      unconfigured: true,
      error:
        "Stripe Identity is not configured in this environment. Add STRIPE_SECRET_KEY when you are ready to verify.",
    };
  }

  const existing = await session.supabase
    .from("owner_profiles")
    .select("id, kyb_status")
    .eq("user_id", session.userId)
    .maybeSingle();

  if (existing.error || !existing.data) {
    return { ok: false, error: "Save the motel details before identity." };
  }

  const origin = await siteOrigin();
  const body = new URLSearchParams({
    type: "document",
    return_url: `${origin}/motel-owner/kyb`,
    "metadata[owner_email]": session.email,
  });

  try {
    const response = await fetch(
      "https://api.stripe.com/v1/identity/verification_sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
        cache: "no-store",
      },
    );
    const payload = (await response.json()) as {
      url?: string;
      error?: { message?: string };
    };

    if (!response.ok || !payload.url) {
      console.error(
        "Owner Stripe Identity failed:",
        payload.error?.message ?? response.status,
      );
      return {
        ok: false,
        error: "Stripe Identity could not start. Check the secret key and try again.",
      };
    }

    const kybStatus =
      existing.data.kyb_status === "verified" ? "verified" : "pending";
    const updated = await session.supabase
      .from("owner_profiles")
      .update({
        stripe_identity_status: "pending",
        kyb_status: kybStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.data.id);

    if (updated.error) {
      console.error("Owner identity status failed:", updated.error.message);
    }

    return { ok: true, url: payload.url };
  } catch (error) {
    console.error("Owner Stripe Identity request failed:", error);
    return { ok: false, error: "Stripe Identity did not respond." };
  }
}

export async function listOwnerPlacements() {
  const session = await requireSession();
  if (!session) return { ok: false as const, error: "Sign in to continue." };

  const admin = (() => {
    try {
      return createSupabaseAdminClient();
    } catch {
      return null;
    }
  })();

  const owner = await session.supabase
    .from("owner_profiles")
    .select("id")
    .eq("user_id", session.userId)
    .maybeSingle();

  if (owner.error || !owner.data) {
    return { ok: true as const, data: [] };
  }

  const placements = await session.supabase
    .from("placements")
    .select("id, manager_id, amount_aud, status, hired_at, guarantee_expires_at")
    .eq("owner_id", owner.data.id)
    .order("created_at", { ascending: false });

  if (placements.error) {
    console.error("Placement list failed:", placements.error.message);
    return { ok: false as const, error: "Could not load placements." };
  }

  const managerIds = [
    ...new Set((placements.data ?? []).map((row) => row.manager_id)),
  ];
  const names = new Map<string, string>();
  if (managerIds.length > 0 && admin) {
    const profiles = await admin
      .from("manager_profiles")
      .select("id, full_name")
      .in("id", managerIds);
    for (const profile of profiles.data ?? []) {
      names.set(profile.id, profile.full_name);
    }
  }

  return {
    ok: true as const,
    data: (placements.data ?? []).map((row) => ({
      id: row.id,
      managerName: names.get(row.manager_id) ?? "Manager",
      amountAud: row.amount_aud,
      status: row.status as PlacementStatus,
      hiredAt: row.hired_at,
      guaranteeExpiresAt: row.guarantee_expires_at,
    })),
  };
}
