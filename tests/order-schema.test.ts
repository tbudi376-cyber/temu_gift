import { describe, expect, it } from "vitest";
import {
  buildAdminConfirmWhatsappUrl,
  buildSaveToWhatsappUrl,
  buyerContactSchema,
  createOrderSubmitSchema,
  customSlugSchema,
  formatRupiah,
  hasFormulaTriggerPrefix,
  normalizeWhatsappNumber,
  orderPasswordSchema,
  orderSubmitSchema,
  themeConfigSchema,
} from "@/lib/order-schema";
import { anniversaryContentSchema } from "@/templates/anniversary/schema";
import { birthdayStoryDemoContent } from "@/templates/birthday-story/demo";
import { greetingLiteContentSchema } from "@/templates/greeting-lite/schema";

describe("normalizeWhatsappNumber", () => {
  it("menormalkan awalan 0, +62, dan 62 dengan pemisah umum menjadi format 62...", () => {
    expect(normalizeWhatsappNumber("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWhatsappNumber("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWhatsappNumber("6281234567890")).toBe("6281234567890");
    expect(normalizeWhatsappNumber("  0812.3456.789  ")).toBe("628123456789");
    expect(normalizeWhatsappNumber("(+62) 812-345-6789")).toBe("628123456789");
    expect(normalizeWhatsappNumber("081234567")).toBe("6281234567");
    expect(normalizeWhatsappNumber("08123456789012")).toBe("628123456789012");
  });

  it("mengembalikan string kosong untuk nomor mengandung huruf, kode negara lain, atau panjang tidak valid", () => {
    const invalidInputs = [
      "",
      "   ",
      "0812abc3456",
      "+62812xyz7890",
      "08123456",
      "081234567890123",
      "+14155552671",
      "+08123456789",
      "1234567890",
      "008123456789",
      "0812@345678",
    ];
    for (const raw of invalidInputs) {
      expect(normalizeWhatsappNumber(raw)).toBe("");
    }
  });
});

describe("buyerContactSchema", () => {
  it("memangkas buyerName dan menormalkan buyerWhatsapp ke format 62...", () => {
    const res = buyerContactSchema.safeParse({
      buyerName: "  Bimo Pratama  ",
      buyerWhatsapp: "0812-3456-7890",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data).toEqual({
        buyerName: "Bimo Pratama",
        buyerWhatsapp: "6281234567890",
      });
    }
  });

  it("menolak buyerName kosong atau > 60 karakter serta nomor WhatsApp tidak valid", () => {
    expect(
      buyerContactSchema.safeParse({
        buyerName: "   ",
        buyerWhatsapp: "081234567890",
      }).success,
    ).toBe(false);

    expect(
      buyerContactSchema.safeParse({
        buyerName: "A".repeat(61),
        buyerWhatsapp: "081234567890",
      }).success,
    ).toBe(false);

    expect(
      buyerContactSchema.safeParse({
        buyerName: "Bimo",
        buyerWhatsapp: "0812abc",
      }).success,
    ).toBe(false);

    expect(
      buyerContactSchema.safeParse({
        buyerName: "Bimo",
        buyerWhatsapp: "",
      }).success,
    ).toBe(false);
  });
});

describe("orderPasswordSchema", () => {
  it("mengizinkan password kosong/tidak diisi serta password 4..60 karakter dengan hint <= 80", () => {
    expect(orderPasswordSchema.safeParse({}).success).toBe(true);
    expect(
      orderPasswordSchema.safeParse({ password: "", passwordHint: "" }),
    ).toEqual({
      success: true,
      data: { password: "", passwordHint: "" },
    });

    expect(
      orderPasswordSchema.safeParse({
        password: "1234",
        passwordHint: "  Empat angka  ",
      }),
    ).toEqual({
      success: true,
      data: { password: "1234", passwordHint: "Empat angka" },
    });

    expect(
      orderPasswordSchema.safeParse({
        password: "p".repeat(60),
        passwordHint: "h".repeat(80),
      }).success,
    ).toBe(true);
  });

  it("menolak password < 4 karakter, > 60 karakter, hanya spasi, atau hint > 80 karakter", () => {
    expect(
      orderPasswordSchema.safeParse({ password: "123", passwordHint: "" })
        .success,
    ).toBe(false);
    expect(
      orderPasswordSchema.safeParse({ password: "    ", passwordHint: "" })
        .success,
    ).toBe(false);
    expect(
      orderPasswordSchema.safeParse({
        password: "p".repeat(61),
        passwordHint: "",
      }).success,
    ).toBe(false);
    expect(
      orderPasswordSchema.safeParse({
        password: "1234",
        passwordHint: "h".repeat(81),
      }).success,
    ).toBe(false);
  });
});

describe("customSlugSchema & themeConfigSchema", () => {
  it("mengizinkan slug kosong/opsional dan menormalkan slug valid", () => {
    expect(customSlugSchema.safeParse(undefined)).toEqual({
      success: true,
      data: "",
    });
    expect(customSlugSchema.safeParse("")).toEqual({
      success: true,
      data: "",
    });
    expect(customSlugSchema.safeParse("  Dina-Ultah-25  ")).toEqual({
      success: true,
      data: "dina-ultah-25",
    });
    expect(customSlugSchema.safeParse("pendek").success).toBe(false);
    expect(customSlugSchema.safeParse("admin-sari-12").success).toBe(false);
  });

  it("memvalidasi 5 preset tema dan 3 gaya gerak resmi", () => {
    expect(
      themeConfigSchema.safeParse({
        presetId: "midnight-gold",
        motion: "cinematic",
      }).success,
    ).toBe(true);
    expect(
      themeConfigSchema.safeParse({
        presetId: "neon",
        motion: "calm",
      }).success,
    ).toBe(false);
    expect(
      themeConfigSchema.safeParse({
        presetId: "rose",
        motion: "bounce",
      }).success,
    ).toBe(false);
  });
});

describe("orderSubmitSchema", () => {
  function createValidSubmitPayload() {
    return {
      buyerName: "  Bimo Pratama  ",
      buyerWhatsapp: "0812-3456-7890",
      content: birthdayStoryDemoContent,
      theme: { presetId: "rose" as const, motion: "calm" as const },
      customSlug: "Dina-Ultah-25",
      password: "",
      passwordHint: "",
      acceptedTerms: true as const,
    };
  }

  it("menerima payload lengkap valid dengan acceptedTerms: true dan menormalkan bidang terkait", () => {
    const res = orderSubmitSchema.safeParse(createValidSubmitPayload());
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.buyerName).toBe("Bimo Pratama");
      expect(res.data.buyerWhatsapp).toBe("6281234567890");
      expect(res.data.customSlug).toBe("dina-ultah-25");
      expect(res.data.acceptedTerms).toBe(true);
    }

    const withOptionalOmitted = orderSubmitSchema.safeParse({
      buyerName: "Bimo Pratama",
      buyerWhatsapp: "+62 812-3456-7890",
      content: birthdayStoryDemoContent,
      theme: { presetId: "ocean", motion: "playful" },
      acceptedTerms: true,
    });
    expect(withOptionalOmitted.success).toBe(true);
    if (withOptionalOmitted.success) {
      expect(withOptionalOmitted.data.customSlug).toBe("");
      expect(withOptionalOmitted.data.password).toBe("");
      expect(withOptionalOmitted.data.passwordHint).toBe("");
    }
  });

  it("menolak jika acceptedTerms bukan true, konten tidak lengkap, tema/slug/password/WA tidak valid", () => {
    const base = createValidSubmitPayload();
    expect(
      orderSubmitSchema.safeParse({ ...base, acceptedTerms: false }).success,
    ).toBe(false);
    expect(
      orderSubmitSchema.safeParse({ ...base, buyerWhatsapp: "08123" }).success,
    ).toBe(false);
    expect(
      orderSubmitSchema.safeParse({ ...base, customSlug: "admin-123" }).success,
    ).toBe(false);
    expect(
      orderSubmitSchema.safeParse({ ...base, password: "12" }).success,
    ).toBe(false);
    expect(
      orderSubmitSchema.safeParse({
        ...base,
        theme: { presetId: "invalid", motion: "calm" },
      }).success,
    ).toBe(false);
    expect(
      orderSubmitSchema.safeParse({
        ...base,
        content: {
          ...base.content,
          recipient: { name: "", nickname: "" },
        },
      }).success,
    ).toBe(false);
  });
});

describe("formatRupiah & pembangun tautan WhatsApp", () => {
  it("memformat angka menjadi Rupiah tanpa spasi dan tanpa desimal", () => {
    expect(formatRupiah(35000)).toBe("Rp35.000");
    expect(formatRupiah(0)).toBe("Rp0");
    expect(formatRupiah(1250000)).toBe("Rp1.250.000");
  });

  it("buildSaveToWhatsappUrl membuat tautan wa.me/62... dengan kode order & tautan kelola ter-encode", () => {
    const manageUrl = "https://gift.example.id/kelola/TW-ABCD2345?t=rahasiaToken";
    const url = buildSaveToWhatsappUrl({
      buyerWhatsapp: "0812-3456-7890",
      orderCode: "TW-ABCD2345",
      manageUrl,
      priceIdr: 35000,
    });

    expect(url.startsWith("https://wa.me/6281234567890?text=")).toBe(true);
    const parsed = new URL(url);
    const text = parsed.searchParams.get("text") ?? "";
    expect(text).toContain("TW-ABCD2345");
    expect(text).toContain(manageUrl);
    expect(text).toContain("Rp35.000");
  });

  it("buildAdminConfirmWhatsappUrl menormalkan nomor admin dan mengembalikan null jika kosong/tidak valid", () => {
    expect(
      buildAdminConfirmWhatsappUrl({
        adminWa: "",
        orderCode: "TW-ABCD2345",
      }),
    ).toBeNull();
    expect(
      buildAdminConfirmWhatsappUrl({
        adminWa: "tidak-valid",
        orderCode: "TW-ABCD2345",
      }),
    ).toBeNull();

    const url = buildAdminConfirmWhatsappUrl({
      adminWa: "+62 811-2233-4455",
      orderCode: "TW-ABCD2345",
      buyerName: "Bimo",
    });
    expect(url).not.toBeNull();
    expect(url!.startsWith("https://wa.me/6281122334455?text=")).toBe(true);
    const decodedText = new URL(url!).searchParams.get("text") ?? "";
    expect(decodedText).toContain("TW-ABCD2345");
    expect(decodedText).toContain("Bimo");
  });
});

describe("Formula Injection Prevention (Zod Layer 1)", () => {
  it("hasFormulaTriggerPrefix mendeteksi karakter awal formula dan kontrol baris", () => {
    for (const val of ["=1+1", "+62", "-abc", "@cmd", "  =SUM(A1)", "\tA", "\rA", "\nA"]) {
      expect(hasFormulaTriggerPrefix(val)).toBe(true);
    }
    for (const val of ["Bimo", "Bimo + Sari", "user@example.com", "a=b", "", "   "]) {
      expect(hasFormulaTriggerPrefix(val)).toBe(false);
    }
  });

  it("buyerContactSchema menolak buyerName berawalan trigger formula", () => {
    for (const badName of ["=SUM(A1)", "+62812", "-1", "@user", "  =1", "\tBimo"]) {
      const res = buyerContactSchema.safeParse({
        buyerName: badName,
        buyerWhatsapp: "081234567890",
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toBe(
          "Nama pembeli tidak boleh diawali karakter khusus (=, +, -, @).",
        );
      }
    }
  });

  it("orderPasswordSchema menolak passwordHint berawalan trigger formula", () => {
    for (const badHint of ["=1+1", "+hint", "-hint", "@hint", "  =cmd", "\nhint"]) {
      const res = orderPasswordSchema.safeParse({
        password: "1234",
        passwordHint: badHint,
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0]?.message).toBe(
          "Petunjuk kata sandi tidak boleh diawali karakter khusus (=, +, -, @).",
        );
      }
    }
  });

  it("orderSubmitSchema menolak buyerName atau passwordHint berawalan trigger formula", () => {
    const base = {
      buyerName: "Bimo Pratama",
      buyerWhatsapp: "081234567890",
      content: birthdayStoryDemoContent,
      theme: { presetId: "rose" as const, motion: "calm" as const },
      customSlug: "",
      password: "",
      passwordHint: "",
      acceptedTerms: true as const,
    };

    expect(
      orderSubmitSchema.safeParse({ ...base, buyerName: "=IMPORTXML()" }).success,
    ).toBe(false);
    expect(
      orderSubmitSchema.safeParse({ ...base, passwordHint: "@admin" }).success,
    ).toBe(false);
  });
});

describe("createOrderSubmitSchema (multi-template)", () => {
  it("memvalidasi payload submit untuk template anniversary", () => {
    const anniversarySubmitSchema = createOrderSubmitSchema(
      anniversaryContentSchema,
    );
    const res = anniversarySubmitSchema.safeParse({
      buyerName: "  Raka Pratama  ",
      buyerWhatsapp: "0812-3456-7890",
      content: {
        meta: { templateId: "anniversary", schemaVersion: 1, lang: "id" },
        recipient: { name: "Nadia", nickname: "Nad" },
        sender: { name: "Raka" },
        music: { mode: "none" },
        photos: [],
        scenes: {
          loading: { text: "Membuka kenangan..." },
          hook: { text: "Untukmu", nickname: "Nad" },
          hero: { title: "Dua Tahun", subtitle: "Bersama", cta: "Mulai" },
          timeline: {
            items: [
              { date: "2024", title: "Awal", text: "Bertemu", photoIndex: null },
              { date: "2025", title: "Tumbuh", text: "Menetap", photoIndex: null },
              { date: "2026", title: "Kini", text: "Selalu", photoIndex: null },
            ],
          },
          gallery: { enabled: false, captionsFromPhotos: true },
          letter: { enabled: false, text: "" },
          interactive: {
            enabled: false,
            question: "",
            yesLabel: "",
            noLabel: "",
            afterYes: "",
          },
          closing: { headline: "Selamanya", date: "", message: "" },
        },
      },
      theme: { presetId: "rose", motion: "calm" },
      customSlug: "",
      password: "",
      passwordHint: "",
      acceptedTerms: true,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.buyerName).toBe("Raka Pratama");
      expect(res.data.buyerWhatsapp).toBe("6281234567890");
    }

    expect(
      anniversarySubmitSchema.safeParse({
        buyerName: "Raka",
        buyerWhatsapp: "081234567890",
        content: birthdayStoryDemoContent,
        theme: { presetId: "rose", motion: "calm" },
        acceptedTerms: true,
      }).success,
    ).toBe(false);
  });

  it("memvalidasi payload submit untuk template greeting-lite", () => {
    const greetingSubmitSchema = createOrderSubmitSchema(
      greetingLiteContentSchema,
    );
    const res = greetingSubmitSchema.safeParse({
      buyerName: "Dimas",
      buyerWhatsapp: "+62 812-3456-7890",
      content: {
        meta: { templateId: "greeting-lite", schemaVersion: 1, lang: "id" },
        recipient: { name: "Laras", nickname: "" },
        sender: { name: "Dimas" },
        music: { mode: "none" },
        photos: [],
        scenes: {
          occasion: "semangat",
          cover: { title: "" },
          message: { text: "Semangat terus untuk minggu ini!" },
          photos: { enabled: false },
          closing: { text: "", signature: "Dimas" },
        },
      },
      theme: { presetId: "sage", motion: "calm" },
      acceptedTerms: true,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.content.scenes.cover.title).toBe("Tetap Semangat!");
    }

    expect(
      greetingSubmitSchema.safeParse({
        buyerName: "Dimas",
        buyerWhatsapp: "081234567890",
        content: birthdayStoryDemoContent,
        theme: { presetId: "sage", motion: "calm" },
        acceptedTerms: true,
      }).success,
    ).toBe(false);
  });
});
