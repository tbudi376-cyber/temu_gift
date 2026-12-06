import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SITE_URL,
  getMarketingSitemapPaths,
  getPrivateDisallowPaths,
  getSiteUrl,
  OG_DEFAULT_IMAGE_HEIGHT,
  OG_DEFAULT_IMAGE_PATH,
  OG_DEFAULT_IMAGE_WIDTH,
} from "@/lib/site-config";

const ORIGINAL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (ORIGINAL_SITE_URL === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL_SITE_URL;
  }
});

describe("site-config", () => {
  it("menetapkan konstanta OG default yang konsisten", () => {
    expect(DEFAULT_SITE_URL).toBe("https://gift.temuwaktu.example");
    expect(OG_DEFAULT_IMAGE_PATH).toBe("/og/og-default.png");
    expect(OG_DEFAULT_IMAGE_WIDTH).toBe(1200);
    expect(OG_DEFAULT_IMAGE_HEIGHT).toBe(630);
  });

  it("getSiteUrl menghapus trailing slash dan menormalkan URL http/https yang valid", () => {
    expect(getSiteUrl("https://gift.temuwaktu.id/")).toBe(
      "https://gift.temuwaktu.id",
    );
    expect(getSiteUrl("  https://gift.temuwaktu.id///  ")).toBe(
      "https://gift.temuwaktu.id",
    );
    expect(getSiteUrl("http://localhost:3000/")).toBe("http://localhost:3000");
    expect(getSiteUrl("https://gift.temuwaktu.id/sub/")).toBe(
      "https://gift.temuwaktu.id/sub",
    );
  });

  it("getSiteUrl menolak skema non-http/https dan nilai kosong ke fallback", () => {
    expect(getSiteUrl("")).toBe(DEFAULT_SITE_URL);
    expect(getSiteUrl("   ")).toBe(DEFAULT_SITE_URL);
    expect(getSiteUrl("javascript:alert(1)")).toBe(DEFAULT_SITE_URL);
    expect(getSiteUrl("ftp://gift.temuwaktu.id")).toBe(DEFAULT_SITE_URL);
    expect(getSiteUrl("gift.temuwaktu.id")).toBe(DEFAULT_SITE_URL);
    expect(getSiteUrl("https://")).toBe(DEFAULT_SITE_URL);
  });

  it("getSiteUrl membaca NEXT_PUBLIC_SITE_URL saat argumen tidak diberikan dan fallback saat env kosong", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(getSiteUrl()).toBe(DEFAULT_SITE_URL);

    process.env.NEXT_PUBLIC_SITE_URL = "  ";
    expect(getSiteUrl()).toBe(DEFAULT_SITE_URL);

    process.env.NEXT_PUBLIC_SITE_URL = "https://hadiah.temuwaktu.id/";
    expect(getSiteUrl()).toBe("https://hadiah.temuwaktu.id");
  });

  it("getMarketingSitemapPaths hanya berisi tepat 6 rute marketing publik dan 0 rute privat", () => {
    const paths = getMarketingSitemapPaths();
    expect(paths).toEqual([
      "/",
      "/demo/birthday-story",
      "/demo/anniversary",
      "/demo/greeting-lite",
      "/syarat",
      "/privasi",
    ]);
    expect(paths).toHaveLength(6);

    const privatePrefixes = ["/g", "/pesan", "/kelola", "/preview", "/lacak"];
    for (const path of paths) {
      for (const prefix of privatePrefixes) {
        expect(path === prefix || path.startsWith(`${prefix}/`)).toBe(false);
      }
    }
  });

  it("getPrivateDisallowPaths mencakup seluruh rute privat beserta trailing slash", () => {
    expect(getPrivateDisallowPaths()).toEqual([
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
    ]);
  });
});
