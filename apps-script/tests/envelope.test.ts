import { describe, expect, it } from "vitest";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  validateSpikeUploadPayload,
} from "../src/core/envelope";

describe("okResponse & errorResponse", () => {
  it("membentuk amplop sukses dan gagal sesuai kontrak", () => {
    expect(okResponse({ status: "ok" })).toEqual({
      ok: true,
      data: { status: "ok" },
    });
    expect(errorResponse("FORBIDDEN", "Akses ditolak.")).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "Akses ditolak." },
    });
  });
});

describe("parseJsonBody", () => {
  it("menolak body kosong, JSON rusak, dan bukan objek", () => {
    expect(parseJsonBody("")).toEqual({
      ok: false,
      error: { code: "INVALID_INPUT", message: "Body permintaan kosong." },
    });
    expect(parseJsonBody("{rusak").ok).toBe(false);
    expect(parseJsonBody("[1,2,3]").ok).toBe(false);
    expect(parseJsonBody('"teks"').ok).toBe(false);
  });

  it("menerima objek JSON valid", () => {
    expect(parseJsonBody('{"action":"ping"}')).toEqual({
      ok: true,
      body: { action: "ping" },
    });
  });
});

describe("validateSpikeUploadPayload", () => {
  // 1x1 PNG base64 valid
  const sampleBase64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

  it("menerima payload valid dan membersihkan nama berkas", () => {
    const res = validateSpikeUploadPayload({
      filename: "../foto uji (1).png",
      mime: "image/png",
      dataBase64: sampleBase64,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.mime).toBe("image/png");
      expect(res.value.filename).toBe("foto_uji_1.png");
      expect(res.value.estimatedBytes).toBeGreaterThan(0);
    }
  });

  it("menolak MIME di luar whitelist", () => {
    const res = validateSpikeUploadPayload({
      filename: "script.svg",
      mime: "image/svg+xml",
      dataBase64: sampleBase64,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("INVALID_INPUT");
    }
  });

  it("menolak dataBase64 kosong, karakter tidak valid, atau melebihi batas ukuran", () => {
    expect(
      validateSpikeUploadPayload({
        filename: "a.jpg",
        mime: "image/jpeg",
        dataBase64: "",
      }).ok,
    ).toBe(false);

    expect(
      validateSpikeUploadPayload({
        filename: "a.jpg",
        mime: "image/jpeg",
        dataBase64: "bukan-base64!!!@@@",
      }).ok,
    ).toBe(false);

    // > 2.5 MB decoded (~3.5 juta karakter base64)
    const oversized = "A".repeat(3_600_000);
    const overRes = validateSpikeUploadPayload({
      filename: "besar.jpg",
      mime: "image/jpeg",
      dataBase64: oversized,
    });
    expect(overRes.ok).toBe(false);
    if (!overRes.ok) {
      expect(overRes.error.code).toBe("INVALID_INPUT");
    }
  });
});
