import { createClient } from "@supabase/supabase-js";

function cleanEnv(val: string | undefined): string {
  return (val || "").trim().replace(/^["']|["']$/g, "");
}

const supabaseUrl = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabasePublishableKey = cleanEnv(
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
);

export const supabase = createClient(supabaseUrl, supabasePublishableKey);

export function createEphemeralClient() {
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Returns a Supabase client authenticated as the caller via their Bearer JWT.
 * Uses the publishable key so it never depends on SUPABASE_SERVICE_ROLE_KEY.
 */
export function getAuthenticatedClient(accessToken: string) {
  return createClient(supabaseUrl, supabasePublishableKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Returns a Supabase client for server-side operations.
 * Uses SUPABASE_SERVICE_ROLE_KEY if available to bypass RLS safely,
 * otherwise falls back to NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
 */
export function getServiceClient() {
  const serviceKey =
    cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY) || supabasePublishableKey;
  return createClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
