export const ROLE_COOKIE = "mc_role";
export const ACQUISITION_COOKIE = "mc_acq";

/** Tracking codes such as QLD-104. Supabase auth codes are long and do not match. */
export function isAcquisitionCode(value: string) {
  return /^[A-Za-z]{2,5}-\d{1,6}$/.test(value);
}
