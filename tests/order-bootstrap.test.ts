import { describe, expect, it, vi } from "vitest";
import type {
  ApiErrorCode,
  CreateOrderResult,
  GetOrderResult,
  GiftApi,
  PublicConfigData,
} from "@/lib/api/types";
import {
  bootstrapOrderWizardInitial,
  createBrowserOrderDraftStorage,
  type OrderDraftStorage,
  startNewOrderSession,
  type StoredActiveDraft,
} from "@/lib/order-bootstrap";
import { getTemplate } from "@/templates";

const TEST_CONFIG: PublicConfigData = {
  priceIdr: 35000,
  adminWa: "6281234567890",
  qrisUrl: "https://example.com/qris.png",
  payInstructions: "Transfer ke rekening atau pindai QRIS.",
  termsVersion: "2026-10",
  activeDays: 365,
  draftDays: 7,
  graceDays: 30,
  templates: [],
  musicTracks: [],
};

function makeTemplate() {
  const template = getTemplate("birthday-story");
  if (!template) {
    throw new Error("Template birthday-story harus terdaftar.");
  }
  return template;
}

function makeOrderResult(
  overrides: Partial<GetOrderResult> = {},
): GetOrderResult {
  const template = makeTemplate();
  return {
    orderCode: "TW-12345678",
    templateId: template.id,
    status: "draft",
    canEdit: true,
    accessMode: "buyer",
    buyerName: "Raka",
    buyerWhatsapp: "6281234567890",
    priceIdr: 35000,
    hasPaymentProof: false,
    paidAt: "",
    reviewedAt: "",
    rejectReason: "",
    acceptedTermsAt: "",
    draftExpiresAt: "2026-12-20T00:00:00.000Z",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    publicId: "",
    customSlug: "raka-ultah",
    hasPassword: false,
    passwordHint: "",
    theme: { presetId: "rose", motion: "calm" },
    content: template.createEmptyContent() as unknown as Record<string, unknown>,
    photos: [],
    photoUrls: {},
    expiresAt: "",
    isSuspended: false,
    ...overrides,
  };
}

function makeMemoryStorage(initial?: StoredActiveDraft | null) {
  let activeDraft: StoredActiveDraft | null = initial ?? null;
  return {
    readActiveDraft: vi.fn<OrderDraftStorage["readActiveDraft"]>(
      () => activeDraft,
    ),
    writeActiveDraft: vi.fn<OrderDraftStorage["writeActiveDraft"]>(
      (_templateId, draft) => {
        activeDraft = draft;
      },
    ),
    clearActiveDraft: vi.fn<OrderDraftStorage["clearActiveDraft"]>(() => {
      activeDraft = null;
    }),
    clearDraftCache: vi.fn<OrderDraftStorage["clearDraftCache"]>(),
  };
}

describe("order-bootstrap", () => {
  it("Kasus 1: tidak memanggil getOrder atau createOrder saat belum ada draf tersimpan", async () => {
    const template = makeTemplate();
    const storage = makeMemoryStorage(null);
    const getPublicConfig = vi.fn<GiftApi["getPublicConfig"]>(async () => ({
      ok: true,
      data: TEST_CONFIG,
    }));
    const getOrder = vi.fn<GiftApi["getOrder"]>();

    const outcome = await bootstrapOrderWizardInitial({
      template,
      api: { getPublicConfig, getOrder },
      storage,
    });

    expect(getPublicConfig).toHaveBeenCalledTimes(1);
    expect(getOrder).not.toHaveBeenCalled();
    expect(outcome).toEqual({
      status: "awaiting_start",
      config: TEST_CONFIG,
      configWarning: null,
      notice: null,
    });
  });

  it("Kasus 2: memulihkan sesi draf saat storedDraft valid dan canEdit true", async () => {
    const template = makeTemplate();
    const storage = makeMemoryStorage({
      orderCode: "TW-12345678",
      manageToken: "tok-rahasia",
    });
    const getPublicConfig = vi.fn<GiftApi["getPublicConfig"]>(async () => ({
      ok: true,
      data: TEST_CONFIG,
    }));
    const getOrder = vi.fn<GiftApi["getOrder"]>(async () => ({
      ok: true,
      data: makeOrderResult(),
    }));

    const outcome = await bootstrapOrderWizardInitial({
      template,
      api: { getPublicConfig, getOrder },
      storage,
    });

    expect(getOrder).toHaveBeenCalledTimes(1);
    expect(getOrder).toHaveBeenCalledWith({
      orderCode: "TW-12345678",
      token: "tok-rahasia",
    });
    expect(outcome.status).toBe("ready");
    if (outcome.status === "ready") {
      expect(outcome.session.orderCode).toBe("TW-12345678");
      expect(outcome.session.manageToken).toBe("tok-rahasia");
      expect(outcome.session.isResumedDraft).toBe(true);
      expect(outcome.session.initialBuyerName).toBe("Raka");
      expect(outcome.session.initialCustomSlug).toBe("raka-ultah");
      expect(outcome.config).toEqual(TEST_CONFIG);
      expect(outcome.configWarning).toBeNull();
    }
  });

  it.each<ApiErrorCode>([
    "EXPIRED",
    "NOT_FOUND",
    "FORBIDDEN",
    "INVALID_INPUT",
    "LOCKED",
    "SUSPENDED",
  ])(
    "Kasus 3a: menghapus draf lokal dan kembali ke awaiting_start saat getOrder gagal dengan error terminal %s",
    async (errorCode) => {
      const template = makeTemplate();
      const storage = makeMemoryStorage({
        orderCode: "TW-OLD00001",
        manageToken: "tok-lama",
      });
      const getPublicConfig = vi.fn<GiftApi["getPublicConfig"]>(async () => ({
        ok: true,
        data: TEST_CONFIG,
      }));
      const getOrder = vi.fn<GiftApi["getOrder"]>(async () => ({
        ok: false,
        error: { code: errorCode, message: "Draf tidak tersedia." },
      }));

      const outcome = await bootstrapOrderWizardInitial({
        template,
        api: { getPublicConfig, getOrder },
        storage,
      });

      expect(storage.clearActiveDraft).toHaveBeenCalledWith(
        template.id,
        "TW-OLD00001",
      );
      expect(outcome).toEqual({
        status: "awaiting_start",
        config: TEST_CONFIG,
        configWarning: null,
        notice:
          "Draf sebelumnya sudah berakhir atau tidak lagi dapat diedit. Anda dapat memulai draf baru di bawah ini.",
      });
    },
  );

  it("Kasus 3b: menghapus draf lokal dan kembali ke awaiting_start saat canEdit false atau templateId tidak cocok", async () => {
    const template = makeTemplate();
    const storage = makeMemoryStorage({
      orderCode: "TW-MISMATCH",
      manageToken: "tok-lama",
    });
    const getPublicConfig = vi.fn<GiftApi["getPublicConfig"]>(async () => ({
      ok: true,
      data: TEST_CONFIG,
    }));
    const getOrder = vi.fn<GiftApi["getOrder"]>(async () => ({
      ok: true,
      data: makeOrderResult({
        orderCode: "TW-MISMATCH",
        templateId: "anniversary",
        canEdit: false,
      }),
    }));

    const outcome = await bootstrapOrderWizardInitial({
      template,
      api: { getPublicConfig, getOrder },
      storage,
    });

    expect(storage.clearActiveDraft).toHaveBeenCalledWith(
      template.id,
      "TW-MISMATCH",
    );
    expect(outcome.status).toBe("awaiting_start");
    if (outcome.status === "awaiting_start") {
      expect(outcome.notice).toBe(
        "Draf sebelumnya sudah berakhir atau tidak lagi dapat diedit. Anda dapat memulai draf baru di bawah ini.",
      );
    }
  });

  it.each<ApiErrorCode>(["SERVER_BUSY", "INTERNAL"])(
    "Kasus 4: mengembalikan status error dengan canAbandonStoredDraft true tanpa menghapus draf lokal saat %s",
    async (errorCode) => {
      const template = makeTemplate();
      const storage = makeMemoryStorage({
        orderCode: "TW-TEMP0001",
        manageToken: "tok-temp",
      });
      const getPublicConfig = vi.fn<GiftApi["getPublicConfig"]>(async () => ({
        ok: true,
        data: TEST_CONFIG,
      }));
      const getOrder = vi.fn<GiftApi["getOrder"]>(async () => ({
        ok: false,
        error: { code: errorCode, message: "Server sedang sibuk." },
      }));

      const outcome = await bootstrapOrderWizardInitial({
        template,
        api: { getPublicConfig, getOrder },
        storage,
      });

      expect(storage.clearActiveDraft).not.toHaveBeenCalled();
      expect(outcome).toEqual({
        status: "error",
        message: "Server sedang sibuk.",
        canAbandonStoredDraft: true,
        config: TEST_CONFIG,
        configWarning: null,
      });
    },
  );

  it("Kasus 5: startNewOrderSession menolak tanpa memanggil createOrder jika turnstileEnabled true dan token kosong", async () => {
    const template = makeTemplate();
    const storage = makeMemoryStorage(null);
    const createOrder = vi.fn<GiftApi["createOrder"]>();

    const outcome = await startNewOrderSession({
      template,
      config: TEST_CONFIG,
      api: { createOrder },
      storage,
      turnstileEnabled: true,
      turnstileToken: "",
      honeypot: "",
    });

    expect(createOrder).not.toHaveBeenCalled();
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.message.trim().length).toBeGreaterThan(0);
    }
  });

  it("Kasus 6: startNewOrderSession menolak tanpa memanggil createOrder jika honeypot terisi", async () => {
    const template = makeTemplate();
    const storage = makeMemoryStorage(null);
    const createOrder = vi.fn<GiftApi["createOrder"]>();

    const outcome = await startNewOrderSession({
      template,
      config: TEST_CONFIG,
      api: { createOrder },
      storage,
      turnstileEnabled: false,
      honeypot: "spam",
    });

    expect(createOrder).not.toHaveBeenCalled();
    expect(outcome.ok).toBe(false);
  });

  it("Kasus 7: startNewOrderSession memanggil createOrder 1x, menyimpan draf baru, dan menghapus cache previousOrderCode yang berbeda", async () => {
    const template = makeTemplate();
    const storage = makeMemoryStorage(null);
    const created: CreateOrderResult = {
      orderCode: "TW-NEW00002",
      manageToken: "tok-baru-2",
      templateId: template.id,
      status: "draft",
      draftExpiresAt: "2026-12-25T00:00:00.000Z",
      priceIdr: 0,
    };
    const createOrder = vi.fn<GiftApi["createOrder"]>(async () => ({
      ok: true,
      data: created,
    }));

    const outcome = await startNewOrderSession({
      template,
      config: TEST_CONFIG,
      api: { createOrder },
      storage,
      turnstileEnabled: true,
      turnstileToken: "tok-turnstile-valid",
      honeypot: "",
      previousOrderCode: "TW-OLD00001",
    });

    expect(createOrder).toHaveBeenCalledTimes(1);
    expect(createOrder).toHaveBeenCalledWith({
      templateId: template.id,
      turnstileToken: "tok-turnstile-valid",
      honeypot: "",
    });
    expect(storage.writeActiveDraft).toHaveBeenCalledWith(template.id, {
      orderCode: "TW-NEW00002",
      manageToken: "tok-baru-2",
    });
    expect(storage.clearDraftCache).toHaveBeenCalledWith("TW-OLD00001");
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.session.orderCode).toBe("TW-NEW00002");
      expect(outcome.session.manageToken).toBe("tok-baru-2");
      expect(outcome.session.orderStatus).toBe("draft");
      expect(outcome.session.priceIdr).toBe(35000);
      expect(outcome.session.isResumedDraft).toBe(false);
    }
  });

  it("createBrowserOrderDraftStorage aman saat dipanggil di lingkungan SSR tanpa window", () => {
    const storage = createBrowserOrderDraftStorage();
    expect(storage.readActiveDraft("birthday-story")).toBeNull();
    expect(() =>
      storage.writeActiveDraft("birthday-story", {
        orderCode: "TW-1",
        manageToken: "tok",
      }),
    ).not.toThrow();
    expect(() =>
      storage.clearActiveDraft("birthday-story", "TW-1"),
    ).not.toThrow();
    expect(() => storage.clearDraftCache("TW-1")).not.toThrow();
  });
});
