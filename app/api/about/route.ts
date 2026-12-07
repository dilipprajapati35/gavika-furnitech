import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_ABOUT_DETAILS,
  normalizeAboutDetails,
} from "@/data/about-data";
import {
  createEphemeralClient,
  getAuthenticatedClient,
  getServiceClient,
} from "@/utils/supabase/client";

const ABOUT_STORAGE_BUCKET = "gavika-project-files";
const ABOUT_STORAGE_PATH = "site-config/about-details.json";

export const dynamic = "force-dynamic";

async function readAboutFromClient(client: ReturnType<typeof createEphemeralClient>) {
  // 1. Try primary database table `site_settings`
  const { data: row, error: dbErr } = await client
    .from("site_settings")
    .select("value")
    .eq("key", "about_details")
    .maybeSingle();

  if (!dbErr && row?.value) {
    return {
      details: normalizeAboutDetails(row.value),
      source: "database" as const,
    };
  }

  // 2. Fallback to public Storage JSON file (`site-config/about-details.json`)
  const { data: fileBlob, error: storageErr } = await client.storage
    .from(ABOUT_STORAGE_BUCKET)
    .download(ABOUT_STORAGE_PATH);

  if (!storageErr && fileBlob) {
    try {
      const text = await fileBlob.text();
      const parsed = JSON.parse(text);
      return {
        details: normalizeAboutDetails(parsed),
        source: "storage" as const,
      };
    } catch {
      // Ignore corrupt JSON
    }
  }

  return null;
}

export async function GET() {
  try {
    // Try service client first (if configured cleanly on server), otherwise public client
    const serviceResult = await readAboutFromClient(getServiceClient());
    if (serviceResult) {
      return NextResponse.json(serviceResult, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

    const publicClient = createEphemeralClient();
    const publicResult = await readAboutFromClient(publicClient);
    if (publicResult) {
      return NextResponse.json(publicResult, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

    // 3. Direct public Storage URL fallback
    const { data: urlData } = publicClient.storage
      .from(ABOUT_STORAGE_BUCKET)
      .getPublicUrl(ABOUT_STORAGE_PATH);
    if (urlData?.publicUrl) {
      const storageRes = await fetch(`${urlData.publicUrl}?t=${Date.now()}`, {
        cache: "no-store",
      }).catch(() => null);
      if (storageRes?.ok) {
        const parsed = await storageRes.json().catch(() => null);
        if (parsed) {
          return NextResponse.json(
            {
              details: normalizeAboutDetails(parsed),
              source: "storage",
            },
            { headers: { "Cache-Control": "no-store, max-age=0" } }
          );
        }
      }
    }

    return NextResponse.json(
      {
        details: DEFAULT_ABOUT_DETAILS,
        source: "default",
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load about configuration";
    return NextResponse.json(
      {
        details: DEFAULT_ABOUT_DETAILS,
        source: "default",
        error: message,
      },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();

    if (!token) {
      return NextResponse.json(
        { error: "Authentication required to update About page details." },
        { status: 401 }
      );
    }

    // Verify user token using public client first (guaranteed valid env key on Vercel),
    // falling back to service client if needed.
    const publicAuthClient = createEphemeralClient();
    let {
      data: { user },
      error: authError,
    } = await publicAuthClient.auth.getUser(token);

    if (authError || !user) {
      const serviceAuth = await getServiceClient().auth.getUser(token);
      user = serviceAuth.data.user;
      authError = serviceAuth.error;
    }

    if (authError || !user) {
      return NextResponse.json(
        {
          error:
            authError?.message &&
            !authError.message.toLowerCase().includes("invalid jwt")
              ? `Session verification failed: ${authError.message}`
              : "Invalid or expired session. Please log in again.",
        },
        { status: 401 }
      );
    }

    // Prefer user-scoped authenticated client (works cleanly with RLS even without SERVICE_ROLE_KEY),
    // and fall back to service client if available.
    const userClient = getAuthenticatedClient(token);
    const serviceClient = getServiceClient();

    // Verify user is an authorized admin
    let { data: adminRow, error: adminErr } = await userClient
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if ((adminErr || !adminRow) && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const svcCheck = await serviceClient
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      adminRow = svcCheck.data;
      adminErr = svcCheck.error;
    }

    if (adminErr || !adminRow) {
      return NextResponse.json(
        { error: "Admin access is required to edit About page content." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rawDetails = body?.details ?? body;
    if (!rawDetails || typeof rawDetails !== "object") {
      return NextResponse.json(
        { error: "Invalid About details payload." },
        { status: 400 }
      );
    }

    const normalized = normalizeAboutDetails(rawDetails);
    const persistedTo: string[] = [];
    const errors: string[] = [];

    // 1. Try saving to `site_settings` table (try service client first if valid, then user client)
    const dbClients = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? [serviceClient, userClient]
      : [userClient];

    let dbSaved = false;
    for (const client of dbClients) {
      const { error: dbErr } = await client.from("site_settings").upsert(
        {
          key: "about_details",
          value: normalized,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );
      if (!dbErr) {
        dbSaved = true;
        persistedTo.push("database");
        break;
      } else {
        errors.push(`DB: ${dbErr.message}`);
      }
    }

    // 2. Always mirror to Supabase Storage JSON for zero-migration resilience
    const jsonBuffer = Buffer.from(JSON.stringify(normalized, null, 2), "utf-8");
    let storageSaved = false;
    for (const client of dbClients) {
      const { error: storageErr } = await client.storage
        .from(ABOUT_STORAGE_BUCKET)
        .upload(ABOUT_STORAGE_PATH, jsonBuffer, {
          contentType: "application/json",
          upsert: true,
          cacheControl: "0",
        });
      if (!storageErr) {
        storageSaved = true;
        persistedTo.push("storage");
        break;
      } else {
        errors.push(`Storage: ${storageErr.message}`);
      }
    }

    if (!dbSaved && !storageSaved) {
      return NextResponse.json(
        {
          error:
            "Could not save About settings to Supabase. " + errors.join(" | "),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      details: normalized,
      persistedTo,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Unexpected server error saving About details.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
