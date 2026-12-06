import type { SupabaseClient } from "@supabase/supabase-js";

export const LISTING_IMAGES_BUCKET = "campus-listing-images";

/**
 * Verifies that an uploaded listing image path belongs to the authenticated user
 * and follows the UUID folder/filename layout produced by /api/listing-images.
 */
export function isOwnedListingImagePath(path: string | undefined, userId: string): path is string {
  return Boolean(path && path.startsWith(`${userId}/`) && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path));
}

/**
 * Resolves the public URL for an image stored in the campus-listing-images bucket.
 */
export function getListingImagePublicUrl(supabase: SupabaseClient, imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  return supabase.storage.from(LISTING_IMAGES_BUCKET).getPublicUrl(imagePath).data.publicUrl;
}

