/* Client-safe helpers for image URLs. All images are stored locally and served from /uploads. */

export type MediaLike = {
  _id?: string;
  provider: string;
  url: string;
  width?: number;
  height?: number;
  alt?: string;
};

/** Returns the image URL (Next's image optimiser handles resizing for <Image>). */
export function mediaUrl(media: MediaLike | null | undefined, _opts?: { w?: number; h?: number; crop?: string }) {
  void _opts;
  return media?.url || null;
}

/** Optimised URL for raw <img>/CSS usage, via Next's image optimiser. */
export function optimizedUrl(media: MediaLike | null | undefined, width: number) {
  if (!media?.url) return null;
  const allowed = [64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];
  const w = allowed.find((a) => a >= width) ?? 3840;
  return `/_next/image?url=${encodeURIComponent(media.url)}&w=${w}&q=75`;
}
