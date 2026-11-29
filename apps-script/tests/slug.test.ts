import { describe, expect, it } from "vitest";
import { PUBLIC_ID_ALPHABET, type RandomBytesFn } from "../src/core/codes";
import {
  appendRandomSlugSuffix,
  MAX_CUSTOM_SLUG_LENGTH,
  MIN_CUSTOM_SLUG_LENGTH,
  normalizeSlugInput,
  RESERVED_SLUGS,
  validateCustomSlug,
} from "../src/core/slug";

describe("konstanta slug kustom", () => {
  it("menetapkan batas panjang 8 sampai 40 karakter", () => {
    expect(MIN_CUSTOM_SLUG_LENGTH).toBe(8);
    expect(MAX_CUSTOM_SLUG_LENGTH).toBe(40);
  });

  it("menyertakan seluruh rute dan merek utama dalam RESERVED_SLUGS", () => {
    const expectedReserved = [
      "admin",
      "administrator",
      "kelola",
      "preview",
      "lacak",
      "pesan",
      "sukses",
      "demo",
      "gift",
      "temu-waktu",
      "temuwaktu",
      "syarat",
      "privasi",
      "api",
      "assets",
      "public",
      "static",
      "health",
      "status",
      "root",
      "support",
      "help",
    ];
    for (const slug of expectedReserved) {
      expect(RESERVED_SLUGS.has(slug)).toBe(true);
    }
  });
});

describe("normalizeSlugInput", () => {
  it("menormalisasi spasi tepi, huruf besar, tanda baca, dan spasi internal", () => {
    expect(normalizeSlugInput("  Dina Ultah! 25  ")).toBe("dina-ultah-25");
  });

  it("mengompres underscore, spasi, dan tanda hubung ganda serta menghapus tanda hubung di tepi", () => {
    expect(normalizeSlugInput("___dina__ultah---25  ")).toBe("dina-ultah-25");
    expect(normalizeSlugInput("--Sari & Bimo--")).toBe("sari-bimo");
    expect(normalizeSlugInput("Café_Ultah.2026/01")).toBe("cafe-ultah-2026-01");
  });

  it("mengembalikan string kosong untuk input tanpa karakter alfanumerik", () => {
    expect(normalizeSlugInput("   --- !!!   ")).toBe("");
    expect(normalizeSlugInput("")).toBe("");
  });
});

describe("validateCustomSlug", () => {
  it("menerima panjang tepat batas 8 karakter dan 40 karakter", () => {
    const len8 = "dina-123";
    expect(len8).toHaveLength(8);
    expect(validateCustomSlug(len8)).toEqual({ ok: true, slug: len8 });

    const len40 = "a".repeat(40);
    expect(len40).toHaveLength(40);
    expect(validateCustomSlug(len40)).toEqual({ ok: true, slug: len40 });
  });

  it("menolak panjang di bawah 8 karakter (7 char) dan di atas 40 karakter (41 char)", () => {
    const len7 = "dina-12";
    expect(len7).toHaveLength(7);
    expect(validateCustomSlug(len7).ok).toBe(false);

    const len41 = "a".repeat(41);
    expect(len41).toHaveLength(41);
    expect(validateCustomSlug(len41).ok).toBe(false);
  });

  it("menormalkan huruf besar dan spasi tepi sambil tetap memvalidasi pola", () => {
    expect(validateCustomSlug("  Dina-Ultah-25  ")).toEqual({
      ok: true,
      slug: "dina-ultah-25",
    });
  });

  it("menolak awalan '-', akhiran '-', '--', serta karakter non-ASCII/spasi/titik/slash", () => {
    const invalidInputs = [
      "-dina-ultah",
      "dina-ultah-",
      "dina--ultah",
      "dina ultah",
      "dina.ultah",
      "dina/ultah",
      "dina_ultah",
      "dina-café-25",
      "dina-🎉-2025",
      "",
      "   ",
    ];
    for (const input of invalidInputs) {
      expect(validateCustomSlug(input).ok).toBe(false);
    }
  });

  it("menolak tipe non-string", () => {
    expect(validateCustomSlug(null).ok).toBe(false);
    expect(validateCustomSlug(undefined).ok).toBe(false);
    expect(validateCustomSlug(12345678).ok).toBe(false);
    expect(validateCustomSlug({}).ok).toBe(false);
  });

  it("menolak kata terlarang persis, frasa temu-waktu, segmen sensitif, dan kata kasar", () => {
    const rejectedSlugs = [
      "admin",
      "administrator",
      "kelola",
      "preview",
      "lacak",
      "pesan",
      "sukses",
      "demo",
      "gift",
      "temu-waktu",
      "temuwaktu",
      "syarat",
      "privasi",
      "api",
      "assets",
      "public",
      "static",
      "health",
      "status",
      "root",
      "support",
      "help",
      "admin-sari-1234",
      "sari-admin-2025",
      "sari-admin123",
      "hadiah-temu-waktu",
      "temu-waktu-promo",
      "temuwaktu-resmi",
      "official-sari-gift",
      "budi-anjing-123",
      "hadiah-bangsat-99",
      "ultah-fuck-2026",
      "kado-shit-1234",
    ];
    for (const slug of rejectedSlugs) {
      expect(validateCustomSlug(slug).ok).toBe(false);
    }
  });

  it("tidak salah menolak kata umum yang kebetulan mengandung substring pendek (Scunthorpe)", () => {
    expect(validateCustomSlug("asuransi-sari-2026")).toEqual({
      ok: true,
      slug: "asuransi-sari-2026",
    });
    expect(validateCustomSlug("kasur-empuk-budi")).toEqual({
      ok: true,
      slug: "kasur-empuk-budi",
    });
    expect(validateCustomSlug("cocktail-party-25")).toEqual({
      ok: true,
      slug: "cocktail-party-25",
    });
  });

  it("mengizinkan slug demo panjang seperti demo-sari-bimo lolos validasi format agar dicek keunikan di Sheets", () => {
    expect(validateCustomSlug("demo-sari-bimo")).toEqual({
      ok: true,
      slug: "demo-sari-bimo",
    });
    expect(validateCustomSlug("demo-sari-kunci")).toEqual({
      ok: true,
      slug: "demo-sari-kunci",
    });
  });
});

describe("appendRandomSlugSuffix", () => {
  const sequentialBytes: RandomBytesFn = (len) =>
    Uint8Array.from({ length: len }, (_, i) => i);

  it("menambahkan akhiran 4 karakter dari PUBLIC_ID_ALPHABET", () => {
    const result = appendRandomSlugSuffix("Dina Ultah!", sequentialBytes);
    expect(result).toBe("dina-ultah-2345");
    const suffix = result.slice(-4);
    expect(suffix).toHaveLength(4);
    for (const ch of suffix) {
      expect(PUBLIC_ID_ALPHABET).toContain(ch);
    }
    expect(validateCustomSlug(result)).toEqual({ ok: true, slug: result });
  });

  it("melewati byte >= 248 secara seragam saat menghasilkan akhiran 4 karakter", () => {
    let call = 0;
    const rejectingRandom: RandomBytesFn = (len) => {
      call += 1;
      if (call === 1) {
        return new Uint8Array([248, 255, 0, 1]);
      }
      return new Uint8Array(len).fill(2);
    };

    const result = appendRandomSlugSuffix("sari-bimo", rejectingRandom);
    expect(result).toBe("sari-bimo-2344");
  });

  it("selalu menghasilkan panjang dalam rentang 8..40 meski base kosong atau sangat pendek", () => {
    const shortInputs = ["", "   ", "---", "a", "ab", "abc"];
    for (const input of shortInputs) {
      const result = appendRandomSlugSuffix(input, sequentialBytes);
      expect(result.length).toBeGreaterThanOrEqual(MIN_CUSTOM_SLUG_LENGTH);
      expect(result.length).toBeLessThanOrEqual(MAX_CUSTOM_SLUG_LENGTH);
      expect(validateCustomSlug(result).ok).toBe(true);
    }
  });

  it("memangkas base panjang secara aman tanpa menyisakan tanda hubung di ujung base", () => {
    // 34 huruf 'a' + '-bbb-ccc' -> potong di 35 berakhir di '-', harus dipangkas jadi 34 huruf 'a'
    const boundaryBase = `${"a".repeat(34)}-bbb-ccc`;
    const result1 = appendRandomSlugSuffix(boundaryBase, sequentialBytes);
    expect(result1).toBe(`${"a".repeat(34)}-2345`);
    expect(result1.length).toBe(39);
    expect(result1).not.toContain("--");
    expect(validateCustomSlug(result1).ok).toBe(true);

    // 50 huruf 'x' -> dipotong 35 karakter + '-' + 4 karakter = tepat 40 karakter
    const veryLongBase = "x".repeat(50);
    const result2 = appendRandomSlugSuffix(veryLongBase, sequentialBytes);
    expect(result2).toBe(`${"x".repeat(35)}-2345`);
    expect(result2.length).toBe(MAX_CUSTOM_SLUG_LENGTH);
    expect(validateCustomSlug(result2).ok).toBe(true);
  });
});
