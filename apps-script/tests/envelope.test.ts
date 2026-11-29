import { describe, expect, it } from "vitest";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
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
