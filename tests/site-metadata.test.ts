import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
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

  it("robots() memblokir rute privat dan menautkan sitemap.xml", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://gift.temuwaktu.id/";
    const result = robots();

    expect(result.sitemap).toBe("https://gift.temuwaktu.id/sitemap.xml");
    expect(result.rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: [...getPrivateDisallowPaths()],
    });
  });

  it("sitemap() memetakan tepat 6 rute marketing tanpa rute privat", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://gift.temuwaktu.id/";
    const entries = sitemap();

    expect(entries).toHaveLength(6);
    expect(entries.map((entry) => entry.url)).toEqual([
      "https://gift.temuwaktu.id/",
      "https://gift.temuwaktu.id/demo/birthday-story",
      "https://gift.temuwaktu.id/demo/anniversary",
      "https://gift.temuwaktu.id/demo/greeting-lite",
      "https://gift.temuwaktu.id/syarat",
      "https://gift.temuwaktu.id/privasi",
    ]);

    const privatePrefixes = ["/g", "/pesan", "/kelola", "/preview", "/lacak"];
    for (const entry of entries) {
      const pathname = new URL(entry.url).pathname;
      for (const prefix of privatePrefixes) {
        expect(pathname === prefix || pathname.startsWith(`${prefix}/`)).toBe(
          false,
        );
      }
    }

    expect(entries[0]).toMatchObject({
      changeFrequency: "weekly",
      priority: 1,
    });
    expect(entries[1]).toMatchObject({
      changeFrequency: "monthly",
      priority: 0.8,
    });
    expect(entries[2]).toMatchObject({
      changeFrequency: "monthly",
      priority: 0.8,
    });
    expect(entries[3]).toMatchObject({
      changeFrequency: "monthly",
      priority: 0.8,
    });
    expect(entries[4]).toMatchObject({
      changeFrequency: "monthly",
      priority: 0.4,
    });
    expect(entries[5]).toMatchObject({
      changeFrequency: "monthly",
      priority: 0.4,
    });
  });

  it("public/og/og-default.png adalah PNG valid berukuran tepat 1200x630 dan < 300 KB", () => {
    const ogPath = path.resolve(process.cwd(), "public/og/og-default.png");
    const buffer = fs.readFileSync(ogPath);

    const pngSignature = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    expect(buffer.subarray(0, 8).equals(pngSignature)).toBe(true);
    expect(buffer.subarray(12, 16).toString("ascii")).toBe("IHDR");

    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    expect(width).toBe(OG_DEFAULT_IMAGE_WIDTH);
    expect(height).toBe(OG_DEFAULT_IMAGE_HEIGHT);
    expect(buffer.length).toBeLessThan(300 * 1024);
  });
});
