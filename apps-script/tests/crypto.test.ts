import { describe, expect, it } from "vitest";
import { timingSafeEqual } from "../src/core/crypto";

describe("timingSafeEqual", () => {
  it("mengembalikan true untuk dua string identik", () => {
    expect(timingSafeEqual("rahasia-123", "rahasia-123")).toBe(true);
    expect(timingSafeEqual("", "")).toBe(true);
  });

  it("mengembalikan false untuk panjang berbeda atau isi berbeda", () => {
    expect(timingSafeEqual("rahasia-123", "rahasia-124")).toBe(false);
    expect(timingSafeEqual("rahasia", "rahasia-panjang")).toBe(false);
    expect(timingSafeEqual("abc", "")).toBe(false);
    expect(timingSafeEqual("", "abc")).toBe(false);
  });

  it("mendukung karakter unicode non-ASCII secara deterministik", () => {
    expect(timingSafeEqual("kunci-αβγ-🎁", "kunci-αβγ-🎁")).toBe(true);
    expect(timingSafeEqual("kunci-αβγ-🎁", "kunci-αβγ-🎂")).toBe(false);
  });
});
