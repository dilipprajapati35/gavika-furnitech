import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_ABOUT_DETAILS,
  normalizeAboutDetails,
} from "@/data/about-data";
import { getServiceClient } from "@/utils/supabase/client";

const ABOUT_STORAGE_BUCKET = "gavika-project-files";
const ABOUT_STORAGE_PATH = "site-config/about-details.json";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getServiceClient();

    // 1. Try primary database table `site_settings`
    const { data: row, error: dbErr } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "about_details")
      .maybeSingle();

    if (!dbErr && row?.value) {
      return NextResponse.json(
        {
          details: normalizeAboutDetails(row.value),
          source: "database",
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // 2. Fallback to public Storage JSON file (`site-config/about-details.json`)
    const { data: fileBlob, error: storageErr } = await supabase.storage
      .from(ABOUT_STORAGE_BUCKET)
      .download(ABOUT_STORAGE_PATH);

    if (!storageErr && fileBlob) {
      try {
        const text = await fileBlob.text();
        const parsed = JSON.parse(text);
        return NextResponse.json(
          {
            details: normalizeAboutDetails(parsed),
            source: "storage",
          },
          { headers: { "Cache-Control": "no-store, max-age=0" } }
        );
      } catch {
        // Ignore corrupt JSON and fall back to defaults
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

    const supabase = getServiceClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Invalid or expired session. Please log in again." },
        { status: 401 }
      );
    }

    // Verify user is an authorized admin
    const { data: adminRow, error: adminErr } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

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

    // 1. Try saving to `site_settings` table
    const { error: dbErr } = await supabase.from("site_settings").upsert(
      {
        key: "about_details",
        value: normalized,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

    if (!dbErr) {
      persistedTo.push("database");
    } else {
      errors.push(`DB: ${dbErr.message}`);
    }

    // 2. Always mirror to Supabase Storage JSON for zero-migration resilience
    const jsonBuffer = Buffer.from(JSON.stringify(normalized, null, 2), "utf-8");
    const { error: storageErr } = await supabase.storage
      .from(ABOUT_STORAGE_BUCKET)
      .upload(ABOUT_STORAGE_PATH, jsonBuffer, {
        contentType: "application/json",
        upsert: true,
        cacheControl: "0",
      });

    if (!storageErr) {
      persistedTo.push("storage");
    } else {
      errors.push(`Storage: ${storageErr.message}`);
    }

    if (persistedTo.length === 0) {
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
