import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getEstimator } from "@/lib/ai/estimator";
import { getProfile, getUser } from "@/lib/auth";
import { serverEnv } from "@/lib/env.server";
import { MAX_UPLOAD_BYTES, sniffImageType } from "@/lib/meals/image";
import { aiCallsToday, remaining } from "@/lib/meals/limits";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";

// Claude usually answers in 5-30 s; leave headroom for the upload and logging.
export const maxDuration = 60;

const fieldsSchema = z.object({
  note: z
    .string()
    .trim()
    .max(300)
    .transform((s) => s || null),
  width: z.coerce.number().int().min(1).max(10_000).optional(),
  height: z.coerce.number().int().min(1).max(10_000).optional(),
});

/** Error codes the client maps to Spanish messages (src/i18n/es.ts → meals.errors). */
type ErrorCode =
  | "unauthorized"
  | "onboarding_required"
  | "bad_request"
  | "file_too_large"
  | "unsupported_type"
  | "daily_limit"
  | "ai_unavailable"
  | "server_error";

function fail(code: ErrorCode, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: code, ...extra }, { status });
}

/**
 * POST multipart/form-data: photo (already resized + EXIF-stripped on the device), note, width, height.
 * Uploads the photo to the user's private folder, asks Claude for an estimate, logs tokens,
 * and returns the estimate for the user to review. Nothing is saved as a meal here.
 */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return fail("unauthorized", 401);
  const profile = await getProfile(user.id);
  if (!profile?.onboarding_completed_at) return fail("onboarding_required", 403);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("bad_request", 400);
  }
  const photo = form.get("photo");
  const fields = fieldsSchema.safeParse({
    note: form.get("note") ?? "",
    width: form.get("width") ?? undefined,
    height: form.get("height") ?? undefined,
  });
  if (!(photo instanceof File) || !fields.success) return fail("bad_request", 400);
  if (photo.size === 0) return fail("bad_request", 400);
  if (photo.size > MAX_UPLOAD_BYTES) return fail("file_too_large", 413);

  const bytes = new Uint8Array(await photo.arrayBuffer());
  const mediaType = sniffImageType(bytes);
  if (!mediaType) return fail("unsupported_type", 415);

  const env = serverEnv();
  const today = localDate(new Date(), profile.timezone);
  const used = await aiCallsToday(user.id, "photo_estimate", today);
  if (used >= env.PHOTO_ANALYSIS_DAILY_LIMIT) return fail("daily_limit", 429, { remaining: 0 });

  let estimator;
  try {
    estimator = getEstimator();
  } catch (error) {
    console.error("estimator unavailable", error);
    return fail("ai_unavailable", 503);
  }

  // 1. Store the photo in the user's private folder (RLS + storage policies apply).
  const supabase = await createClient();
  const ext = mediaType === "image/webp" ? "webp" : "jpg";
  const storagePath = `${user.id}/${randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from("meal-photos")
    .upload(storagePath, bytes, { contentType: mediaType, upsert: false });
  if (uploadError) {
    console.error("photo upload failed", uploadError.message);
    return fail("server_error", 500);
  }
  const { data: photoRow, error: photoError } = await supabase
    .from("photos")
    .insert({
      user_id: user.id,
      storage_path: storagePath,
      bytes: bytes.length,
      width: fields.data.width,
      height: fields.data.height,
    })
    .select("id")
    .single();
  if (photoError || !photoRow) {
    await supabase.storage.from("meal-photos").remove([storagePath]);
    return fail("server_error", 500);
  }

  // 2. Ask Claude.
  const result = await estimator({
    imageBase64: Buffer.from(bytes).toString("base64"),
    mediaType,
    note: fields.data.note,
  });

  // 3. Log tokens and the raw estimate with the secret key (users can't write these tables).
  const admin = createAdminClient();
  if (result.usage) {
    const { error } = await admin.from("ai_usage").insert({
      user_id: user.id,
      feature: "photo_estimate",
      model: result.model,
      local_date: today,
      ...result.usage,
    });
    if (error) console.error("ai_usage insert failed", error.message);
  }
  const hasEstimate = result.status === "ok" || result.status === "not_food";
  const { data: estimateRow, error: estimateError } = await admin
    .from("ai_estimates")
    .insert({
      user_id: user.id,
      photo_id: photoRow.id,
      note: fields.data.note,
      model: result.model,
      status: result.status,
      confidence: hasEstimate ? result.estimate.confidence : null,
      response: hasEstimate ? result.estimate : null,
    })
    .select("id")
    .single();
  if (estimateError) console.error("ai_estimates insert failed", estimateError.message);

  const left = remaining(env.PHOTO_ANALYSIS_DAILY_LIMIT, used + (result.usage ? 1 : 0));
  return NextResponse.json({
    status: result.status,
    estimateId: estimateRow?.id ?? null,
    photoId: photoRow.id,
    estimate: hasEstimate ? result.estimate : null,
    remaining: left,
  });
}
