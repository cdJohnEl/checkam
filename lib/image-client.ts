"use client";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_EDGE = 1600;

export type ImageError = "too_big" | "wrong_type" | "read_fail";

/**
 * Shrinks a screenshot in the browser before upload, so it's fast on slow data.
 * Long chat screenshots keep their height (up to 2.5x the max edge) so text stays readable.
 */
export async function compressImage(file: File): Promise<{ dataUrl: string } | { error: ImageError }> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { error: "wrong_type" };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "too_big" };

  try {
    const bitmap = await loadBitmap(file);
    const { width, height } = bitmap;
    const tall = height > width * 1.8;
    const maxW = tall ? 1080 : MAX_EDGE;
    const maxH = tall ? MAX_EDGE * 2.5 : MAX_EDGE;
    const scale = Math.min(1, maxW / width, maxH / height);
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { error: "read_fail" };
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    if ("close" in bitmap) (bitmap as ImageBitmap).close();

    let quality = 0.82;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (dataUrl.length > 2_800_000 && quality > 0.45) {
      quality -= 0.12;
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    return { dataUrl };
  } catch {
    return { error: "read_fail" };
  }
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through for older Android WebViews */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
