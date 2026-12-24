export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
export const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

export const hasSupabaseConfig = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

export function getAdminRedirectUrl(): string {
  return new URL(`${import.meta.env.BASE_URL}admin/`, window.location.origin).toString();
}
