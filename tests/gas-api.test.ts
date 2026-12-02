import { afterEach, describe, expect, it, vi } from "vitest";
import { createGasApi } from "@/lib/api/gas";

const TEST_API_URL = "https://script.google.com/macros/s/test-deploy/exec";

function makeFetchMock(responseBody: unknown, status = 200) {
  return vi.fn(async () => {
    return new Response(JSON.stringify(responseBody), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
}

function getLastSentRequest(fetchMock: ReturnType<typeof makeFetchMock>) {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0] as unknown as [
    string,
    RequestInit,
  ];
  const parsedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
  return { url, init, body: parsedBody };
}

describe("createGasApi — adminSig & report contract", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("meneruskan adminSig pada getPreview tanpa mencampur token pembeli", async () => {
    const fetchMock = makeFetchMock({
      ok: true,
      data: {
        orderCode: "TW-ABCD1234",
        templateId: "birthday-story",
        status: "active",
        accessMode: "admin",
        theme: { presetId: "rose", motion: "calm" },
        content: {},
        photoUrls: {},
        musicTrack: null,
        draftExpiresAt: "2026-12-10T00:00:00.000Z",
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    const api = createGasApi(TEST_API_URL);
    const res = await api.getPreview({
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-123",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.accessMode).toBe("admin");
    }

    const req = getLastSentRequest(fetchMock);
    expect(req.url).toBe(TEST_API_URL);
    expect(req.body).toEqual({
      action: "getPreview",
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-123",
    });
    expect("token" in req.body).toBe(false);
  });

  it("tetap meneruskan token untuk getPreview mode pembeli tanpa adminSig", async () => {
    const fetchMock = makeFetchMock({
      ok: true,
      data: {
        orderCode: "TW-ABCD1234",
        templateId: "birthday-story",
        status: "draft",
        accessMode: "buyer",
        theme: { presetId: "rose", motion: "calm" },
        content: {},
        photoUrls: {},
        musicTrack: null,
        draftExpiresAt: "2026-12-10T00:00:00.000Z",
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    const api = createGasApi(TEST_API_URL);
    await api.getPreview({
      orderCode: "TW-ABCD1234",
      token: "tok-buyer-123",
    });

    const req = getLastSentRequest(fetchMock);
    expect(req.body).toEqual({
      action: "getPreview",
      orderCode: "TW-ABCD1234",
      token: "tok-buyer-123",
    });
    expect("adminSig" in req.body).toBe(false);
  });

  it("meneruskan adminSig pada getOrder, saveOrder, uploadPhoto, deletePhoto, dan checkSlugAvailability", async () => {
    const api = createGasApi(TEST_API_URL);

    // 1. getOrder
    let fetchMock = makeFetchMock({
      ok: true,
      data: {
        orderCode: "TW-ABCD1234",
        accessMode: "admin",
        canEdit: true,
      },
    });
    vi.stubGlobal("fetch", fetchMock);
    const orderRes = await api.getOrder({
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
    });
    expect(orderRes.ok).toBe(true);
    if (orderRes.ok) {
      expect(orderRes.data.accessMode).toBe("admin");
    }
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "getOrder",
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
    });

    // 2. saveOrder
    fetchMock = makeFetchMock({
      ok: true,
      data: {
        orderCode: "TW-ABCD1234",
        status: "active",
        updatedAt: "2026-12-02T00:00:00.000Z",
        customSlug: "sari-25",
        hasPassword: false,
        passwordHint: "",
        buyerName: "",
        buyerWhatsapp: "",
      },
    });
    vi.stubGlobal("fetch", fetchMock);
    await api.saveOrder({
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
      theme: { presetId: "rose", motion: "calm" },
      content: { recipient: { name: "Sari" } },
    });
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "saveOrder",
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
      theme: { presetId: "rose", motion: "calm" },
      content: { recipient: { name: "Sari" } },
    });

    // 3. uploadPhoto
    fetchMock = makeFetchMock({
      ok: true,
      data: {
        asset: {
          assetId: "asset-1",
          kind: "photo",
          mime: "image/jpeg",
          sizeBytes: 123,
          createdAt: "2026-12-02T00:00:00.000Z",
        },
        photoUrl: "https://example.com/photo.jpg",
      },
    });
    vi.stubGlobal("fetch", fetchMock);
    await api.uploadPhoto({
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
      filename: "foto.jpg",
      mime: "image/jpeg",
      dataBase64: "AAAA",
    });
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "uploadPhoto",
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
      filename: "foto.jpg",
      mime: "image/jpeg",
      dataBase64: "AAAA",
    });

    // 4. deletePhoto
    fetchMock = makeFetchMock({
      ok: true,
      data: { deleted: true, assetId: "asset-1" },
    });
    vi.stubGlobal("fetch", fetchMock);
    await api.deletePhoto({
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
      assetId: "asset-1",
    });
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "deletePhoto",
      orderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
      assetId: "asset-1",
    });

    // 5. checkSlugAvailability
    fetchMock = makeFetchMock({
      ok: true,
      data: { available: true, slug: "sari-25" },
    });
    vi.stubGlobal("fetch", fetchMock);
    await api.checkSlugAvailability({
      slug: "sari-25",
      excludeOrderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
    });
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "checkSlugAvailability",
      slug: "sari-25",
      excludeOrderCode: "TW-ABCD1234",
      adminSig: "sig-admin-1",
    });
  });

  it("tetap meneruskan token mode pembeli pada getOrder, saveOrder, uploadPhoto, deletePhoto, checkSlugAvailability tanpa adminSig", async () => {
    const api = createGasApi(TEST_API_URL);

    let fetchMock = makeFetchMock({ ok: true, data: { orderCode: "TW-1" } });
    vi.stubGlobal("fetch", fetchMock);
    await api.getOrder({ orderCode: "TW-1", token: "tok-1" });
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "getOrder",
      orderCode: "TW-1",
      token: "tok-1",
    });

    fetchMock = makeFetchMock({ ok: true, data: { orderCode: "TW-1" } });
    vi.stubGlobal("fetch", fetchMock);
    await api.saveOrder({ orderCode: "TW-1", token: "tok-1", buyerName: "Bima" });
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "saveOrder",
      orderCode: "TW-1",
      token: "tok-1",
      buyerName: "Bima",
    });

    fetchMock = makeFetchMock({ ok: true, data: { deleted: true, assetId: "a1" } });
    vi.stubGlobal("fetch", fetchMock);
    await api.deletePhoto({ orderCode: "TW-1", token: "tok-1", assetId: "a1" });
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "deletePhoto",
      orderCode: "TW-1",
      token: "tok-1",
      assetId: "a1",
    });

    fetchMock = makeFetchMock({ ok: true, data: { available: true, slug: "uji" } });
    vi.stubGlobal("fetch", fetchMock);
    await api.checkSlugAvailability({
      slug: "uji",
      excludeOrderCode: "TW-1",
      token: "tok-1",
    });
    expect(getLastSentRequest(fetchMock).body).toEqual({
      action: "checkSlugAvailability",
      slug: "uji",
      excludeOrderCode: "TW-1",
      token: "tok-1",
    });
  });

  it("mengirim action report dengan Content-Type text/plain;charset=utf-8 dan memetakan respons sukses", async () => {
    const fetchMock = makeFetchMock({
      ok: true,
      data: {
        reportId: "rep-xyz",
        status: "open",
        createdAt: "2026-12-02T10:00:00.000Z",
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    const api = createGasApi(TEST_API_URL);
    const res = await api.report({
      publicId: "pub-123",
      reason: "harassment",
      note: "Konten mengganggu",
      honeypot: "",
    });

    expect(res).toEqual({
      ok: true,
      data: {
        reportId: "rep-xyz",
        status: "open",
        createdAt: "2026-12-02T10:00:00.000Z",
      },
    });

    const req = getLastSentRequest(fetchMock);
    expect(req.init.method).toBe("POST");
    expect(req.init.headers).toEqual({
      "Content-Type": "text/plain;charset=utf-8",
    });
    expect(req.body).toEqual({
      action: "report",
      publicId: "pub-123",
      reason: "harassment",
      note: "Konten mengganggu",
      honeypot: "",
    });
  });

  it.each(["RATE_LIMITED", "INVALID_INPUT", "NOT_FOUND"] as const)(
    "memetakan amplop error %s pada action report",
    async (code) => {
      const fetchMock = makeFetchMock({
        ok: false,
        error: {
          code,
          message: `Error ${code}`,
        },
      });
      vi.stubGlobal("fetch", fetchMock);

      const api = createGasApi(TEST_API_URL);
      const res = await api.report({
        publicId: "pub-123",
        reason: "spam_scam",
      });

      expect(res).toEqual({
        ok: false,
        error: {
          code,
          message: `Error ${code}`,
        },
      });
    },
  );
});
