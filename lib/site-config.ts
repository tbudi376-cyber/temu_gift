export const DEFAULT_SITE_URL = "https://gift.temuwaktu.example";
export const OG_DEFAULT_IMAGE_PATH = "/og/og-default.png";
export const OG_DEFAULT_IMAGE_WIDTH = 1200;
export const OG_DEFAULT_IMAGE_HEIGHT = 630;

const MARKETING_SITEMAP_PATHS = [
  "/",
  "/demo/birthday-story",
  "/demo/anniversary",
  "/demo/greeting-lite",
  "/syarat",
  "/privasi",
] as const;

const PRIVATE_DISALLOW_PATHS = [
  "/g",
  "/g/",
  "/preview",
  "/preview/",
  "/kelola",
  "/kelola/",
  "/lacak",
  "/lacak/",
  "/pesan",
  "/pesan/",
] as const;

/**
 * Mengembalikan URL dasar situs (http/https tanpa trailing slash) dengan fallback aman.
 */
export function getSiteUrl(raw?: string): string {
  const candidate = (raw ?? process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  if (!candidate) {
    return DEFAULT_SITE_URL;
  }

  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      !parsed.hostname
    ) {
      return DEFAULT_SITE_URL;
    }
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/**
 * Mengembalikan daftar rute publik yang layak diindeks di sitemap.
 */
export function getMarketingSitemapPaths(): readonly string[] {
  return MARKETING_SITEMAP_PATHS;
}

/**
 * Mengembalikan daftar prefiks rute privat yang diblokir dari perayapan mesin pencari.
 */
export function getPrivateDisallowPaths(): readonly string[] {
  return PRIVATE_DISALLOW_PATHS;
}
