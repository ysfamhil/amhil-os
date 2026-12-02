/*
 * Profile pictures. An uploaded picture is resized in the browser to AVATAR_SIZE × AVATAR_SIZE and stored as a
 * data: URL in profiles.avatar_url (no storage bucket needed). Plain constants and checks: no imports, so the
 * server action, the form and Node's test runner share them.
 */

export const AVATAR_SIZE = 256;
/** The longest stored picture, as text (≈ 150 KB of image); a 256 px JPEG is usually 15–40 KB. */
export const AVATAR_MAX_CHARS = 200_000;
/** The largest file the browser will try to read before resizing. */
export const AVATAR_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/**
 * What profiles.avatar_url may hold: nothing, a picture uploaded here (a small raster data: URL), or an https
 * link (the way avatars were set before uploads). Anything else — other schemes, SVG, oversized data — is refused.
 */
export function isAllowedAvatar(value: string | null | undefined): boolean {
  if (value === null || value === undefined || value === "") return true;
  if (value.startsWith("data:")) return value.length <= AVATAR_MAX_CHARS && DATA_URL.test(value);
  try {
    return new URL(value).protocol === "https:" && value.length <= 2048;
  } catch {
    return false;
  }
}
