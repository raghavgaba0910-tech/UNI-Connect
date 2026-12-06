import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const bucket = "campus-listing-images";
const maxFileSize = 5 * 1024 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function matchesImageSignature(contentType: string, bytes: Buffer) {
  if (contentType === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (contentType === "image/webp") return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return false;
}

function resolveContentType(rawType: string, bytes: Buffer): string | null {
  const normalized = rawType.trim().toLowerCase() === "image/jpg" ? "image/jpeg" : rawType.trim().toLowerCase();
  if (extensions[normalized]) {
    return matchesImageSignature(normalized, bytes) ? normalized : null;
  }
  if (!normalized || normalized === "application/octet-stream") {
    for (const candidate of Object.keys(extensions)) {
      if (matchesImageSignature(candidate, bytes)) return candidate;
    }
  }
  return null;
}

export async function POST(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 8, windowMs: 60 * 60 * 1000, prefix: "listing-image-upload" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose an image and try again." }, { status: 400 });
  }

  const file = formData.get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a JPG, PNG, or WebP image." }, { status: 400 });
  if (file.size <= 0 || file.size > maxFileSize) {
    return NextResponse.json({ error: "Images must be JPG, PNG, or WebP and no larger than 5 MB." }, { status: 400 });
  }

  const contents = Buffer.from(await file.arrayBuffer());
  const contentType = resolveContentType(file.type, contents);
  if (!contentType) {
    return NextResponse.json({ error: "Choose a valid JPG, PNG, or WebP image matching its file format." }, { status: 400 });
  }

  const path = `${user.id}/${randomUUID()}.${extensions[contentType]}`;
  const { error } = await supabase.storage.from(bucket).upload(path, contents, {
    contentType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    console.error("Campus listing image upload failed", error);
    return NextResponse.json(
      { error: "The image could not be uploaded. Check that storage migrations (010 and 015) have been applied." },
      { status: 500 }
    );
  }

  return NextResponse.json({ imagePath: path }, { status: 201 });
}
