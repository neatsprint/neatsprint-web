/** Profile-picture input rules shared by the file picker and the camera capture. */

export const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

/** Longest edge kept after downscaling; an avatar never needs more. */
export const AVATAR_MAX_EDGE = 512;

/** Returns the message to show for an unsupported type, or null when it is allowed. */
export function avatarTypeError(type: string): string | null {
  return (AVATAR_TYPES as readonly string[]).includes(type)
    ? null
    : "Choose a PNG, JPEG or WebP image.";
}

/** Returns the message to show for an oversized file, or null when it is allowed. */
export function avatarSizeError(bytes: number): string | null {
  return bytes > AVATAR_MAX_BYTES ? "Choose an image smaller than 5 MB." : null;
}

/**
 * Centre-crops to a square and downscales to `AVATAR_MAX_EDGE`, so a 12 MP phone photo does not
 * become a 12 MB avatar. Falls back to the original blob when the browser cannot decode it; the
 * server still validates the type.
 */
export async function prepareAvatar(blob: Blob): Promise<Blob> {
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") {
    return blob;
  }
  try {
    const bitmap = await createImageBitmap(blob);
    const edge = Math.min(bitmap.width, bitmap.height);
    if (!edge) return blob;
    const target = Math.min(edge, AVATAR_MAX_EDGE);
    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;
    const context = canvas.getContext("2d");
    if (!context) return blob;
    // JPEG has no alpha; a white matte keeps transparent PNG avatars readable.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, target, target);
    context.drawImage(
      bitmap,
      (bitmap.width - edge) / 2,
      (bitmap.height - edge) / 2,
      edge,
      edge,
      0,
      0,
      target,
      target,
    );
    bitmap.close();
    const encoded = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    return encoded ?? blob;
  } catch {
    return blob;
  }
}
