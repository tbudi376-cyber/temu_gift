import { afterEach, describe, expect, it } from "vitest";
import {
  canSubmitWithTurnstile,
  getTurnstileSiteKey,
  isTurnstileEnabled,
  TURNSTILE_SCRIPT_SRC,
} from "@/lib/turnstile";

const ORIGINAL_TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

afterEach(() => {
  if (ORIGINAL_TURNSTILE_KEY === undefined) {
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  } else {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = ORIGINAL_TURNSTILE_KEY;
  }
});

describe("turnstile helpers", () => {
  it("memiliki URL script render=explicit resmi Cloudflare", () => {
    expect(TURNSTILE_SCRIPT_SRC).toBe(
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
    );
  });

  it("getTurnstileSiteKey memangkas spasi dan membaca env saat argumen kosong", () => {
    expect(getTurnstileSiteKey("  ")).toBe("");
    expect(getTurnstileSiteKey(" 0x4AAA ")).toBe("0x4AAA");

    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    expect(getTurnstileSiteKey()).toBe("");

    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "  0x4BBB_ENV  ";
    expect(getTurnstileSiteKey()).toBe("0x4BBB_ENV");
  });

  it("isTurnstileEnabled mengembalikan true hanya jika site key tidak kosong", () => {
    expect(isTurnstileEnabled("")).toBe(false);
    expect(isTurnstileEnabled("   ")).toBe(false);
    expect(isTurnstileEnabled("0x4AAA")).toBe(true);
  });

  it("canSubmitWithTurnstile menegakkan token saat Turnstile aktif", () => {
    expect(canSubmitWithTurnstile({ enabled: false, token: "" })).toEqual({
      allowed: true,
    });

    const rejected = canSubmitWithTurnstile({ enabled: true, token: "   " });
    expect(rejected.allowed).toBe(false);
    if (!rejected.allowed) {
      expect(rejected.errorMessage.trim().length).toBeGreaterThan(0);
    }

    expect(
      canSubmitWithTurnstile({ enabled: true, token: "tok-ok" }),
    ).toEqual({
      allowed: true,
    });
  });
});
