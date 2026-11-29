import { describe, expect, it } from "vitest";
import {
  canTransition,
  evaluateGiftAccess,
  getAllowedTransitions,
  isDraftExpired,
  isEditableOrderStatus,
  isOrderStatus,
  ORDER_STATUSES,
  type OrderStatus,
} from "../src/core/status";

const EXPECTED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  draft: ["awaiting_payment", "deleted"],
  awaiting_payment: ["in_review", "deleted"],
  in_review: ["active", "rejected", "deleted"],
  rejected: ["awaiting_payment", "deleted"],
  active: ["expired", "deleted"],
  expired: ["active", "deleted"],
  deleted: [],
};

describe("ORDER_STATUSES & isOrderStatus", () => {
  it("memuat tepat 7 status order resmi tanpa duplikat", () => {
    expect(ORDER_STATUSES).toEqual([
      "draft",
      "awaiting_payment",
      "in_review",
      "active",
      "expired",
      "rejected",
      "deleted",
    ]);
    expect(new Set(ORDER_STATUSES).size).toBe(7);
  });

  it("mengenali seluruh status valid dan menolak nilai tidak valid", () => {
    for (const status of ORDER_STATUSES) {
      expect(isOrderStatus(status)).toBe(true);
    }

    const invalidValues: unknown[] = [
      "",
      "ACTIVE",
      "draft ",
      "pending",
      "cancelled",
      null,
      undefined,
      123,
      {},
      [],
    ];
    for (const val of invalidValues) {
      expect(isOrderStatus(val)).toBe(false);
    }
  });
});

describe("canTransition & getAllowedTransitions", () => {
  it("mengizinkan dan menolak seluruh pasangan 7x7 sesuai ARCHITECTURE.md §5", () => {
    for (const from of ORDER_STATUSES) {
      const expected = EXPECTED_TRANSITIONS[from];
      expect(getAllowedTransitions(from)).toEqual(expected);

      for (const to of ORDER_STATUSES) {
        expect(canTransition(from, to)).toBe(expected.includes(to));
      }
    }
  });

  it("menolak transisi lompat, mundur tidak sah, dan self-transition", () => {
    expect(canTransition("draft", "active")).toBe(false);
    expect(canTransition("awaiting_payment", "active")).toBe(false);
    expect(canTransition("active", "draft")).toBe(false);
    expect(canTransition("deleted", "active")).toBe(false);
    expect(canTransition("deleted", "deleted")).toBe(false);

    for (const status of ORDER_STATUSES) {
      expect(canTransition(status, status)).toBe(false);
    }
  });

  it("aman saat menerima status tidak valid pada runtime", () => {
    expect(canTransition("unknown" as OrderStatus, "active")).toBe(false);
    expect(getAllowedTransitions("unknown" as OrderStatus)).toEqual([]);
  });
});

describe("evaluateGiftAccess", () => {
  const NOW = Date.UTC(2026, 5, 1, 12, 0, 0);
  const FUTURE = new Date(NOW + 86_400_000).toISOString();
  const PAST = new Date(NOW - 1_000).toISOString();
  const EXACT_NOW = new Date(NOW).toISOString();

  it("mengizinkan gift berstatus active yang tidak suspended dan belum kedaluwarsa", () => {
    expect(
      evaluateGiftAccess({
        orderStatus: "active",
        isSuspended: false,
        expiresAt: FUTURE,
        nowMs: NOW,
      }),
    ).toEqual({ allowed: true });

    expect(
      evaluateGiftAccess({
        orderStatus: "active",
        isSuspended: false,
        expiresAt: "",
        nowMs: NOW,
      }),
    ).toEqual({ allowed: true });

    expect(
      evaluateGiftAccess({
        orderStatus: "active",
        isSuspended: false,
        expiresAt: "   ",
        nowMs: NOW,
      }),
    ).toEqual({ allowed: true });
  });

  it("mengembalikan EXPIRED bila active tetapi expiresAt sudah lewat atau sama dengan nowMs", () => {
    const pastResult = evaluateGiftAccess({
      orderStatus: "active",
      isSuspended: false,
      expiresAt: PAST,
      nowMs: NOW,
    });
    expect(pastResult.allowed).toBe(false);
    if (!pastResult.allowed) {
      expect(pastResult.code).toBe("EXPIRED");
      expect(pastResult.message.length).toBeGreaterThan(0);
    }

    const boundaryResult = evaluateGiftAccess({
      orderStatus: "active",
      isSuspended: false,
      expiresAt: EXACT_NOW,
      nowMs: NOW,
    });
    expect(boundaryResult.allowed).toBe(false);
    if (!boundaryResult.allowed) {
      expect(boundaryResult.code).toBe("EXPIRED");
    }
  });

  it("mengembalikan EXPIRED (fail-closed) bila expiresAt tidak kosong tetapi tidak dapat di-parse sebagai tanggal", () => {
    const result = evaluateGiftAccess({
      orderStatus: "active",
      isSuspended: false,
      expiresAt: "bukan-tanggal",
      nowMs: NOW,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.code).toBe("EXPIRED");
      expect(result.message.length).toBeGreaterThan(0);
    }
  });

  it("mengembalikan EXPIRED bila status order adalah expired", () => {
    const result = evaluateGiftAccess({
      orderStatus: "expired",
      isSuspended: false,
      expiresAt: FUTURE,
      nowMs: NOW,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.code).toBe("EXPIRED");
      expect(result.message.length).toBeGreaterThan(0);
    }
  });

  it("mengembalikan SUSPENDED bila isSuspended true pada status active maupun expired", () => {
    for (const orderStatus of ["active", "expired"]) {
      const result = evaluateGiftAccess({
        orderStatus,
        isSuspended: true,
        expiresAt: FUTURE,
        nowMs: NOW,
      });
      expect(result.allowed).toBe(false);
      if (!result.allowed) {
        expect(result.code).toBe("SUSPENDED");
        expect(result.message.length).toBeGreaterThan(0);
      }
    }
  });

  it("mengembalikan NOT_FOUND untuk status draft, awaiting_payment, in_review, rejected, deleted, atau kosong", () => {
    const hiddenStatuses = [
      "draft",
      "awaiting_payment",
      "in_review",
      "rejected",
      "deleted",
      "",
      "unknown",
    ];
    for (const orderStatus of hiddenStatuses) {
      const result = evaluateGiftAccess({
        orderStatus,
        isSuspended: true,
        expiresAt: FUTURE,
        nowMs: NOW,
      });
      expect(result.allowed).toBe(false);
      if (!result.allowed) {
        expect(result.code).toBe("NOT_FOUND");
        expect(result.message.length).toBeGreaterThan(0);
      }
    }
  });

  it("memakai Date.now() sebagai bawaan ketika nowMs tidak diberikan", () => {
    expect(
      evaluateGiftAccess({
        orderStatus: "active",
        isSuspended: false,
        expiresAt: "2020-01-01T00:00:00.000Z",
      }),
    ).toMatchObject({ allowed: false, code: "EXPIRED" });

    expect(
      evaluateGiftAccess({
        orderStatus: "active",
        isSuspended: false,
        expiresAt: "2099-01-01T00:00:00.000Z",
      }),
    ).toEqual({ allowed: true });
  });
});

describe("isEditableOrderStatus", () => {
  it("mengembalikan true hanya untuk status draft, awaiting_payment, dan rejected", () => {
    expect(isEditableOrderStatus("draft")).toBe(true);
    expect(isEditableOrderStatus("awaiting_payment")).toBe(true);
    expect(isEditableOrderStatus("rejected")).toBe(true);
  });

  it("mengembalikan false untuk in_review, active, expired, deleted, dan status tidak dikenal", () => {
    expect(isEditableOrderStatus("in_review")).toBe(false);
    expect(isEditableOrderStatus("active")).toBe(false);
    expect(isEditableOrderStatus("expired")).toBe(false);
    expect(isEditableOrderStatus("deleted")).toBe(false);
    expect(isEditableOrderStatus("")).toBe(false);
    expect(isEditableOrderStatus("unknown")).toBe(false);
    expect(isEditableOrderStatus(null as unknown as string)).toBe(false);
  });
});

describe("isDraftExpired", () => {
  const NOW = Date.UTC(2026, 5, 1, 12, 0, 0);
  const FUTURE = new Date(NOW + 86_400_000).toISOString();
  const PAST = new Date(NOW - 1_000).toISOString();
  const EXACT_NOW = new Date(NOW).toISOString();

  it("mengembalikan false bila status draft atau awaiting_payment masih berlaku atau draftExpiresAt kosong", () => {
    expect(isDraftExpired("draft", FUTURE, NOW)).toBe(false);
    expect(isDraftExpired("awaiting_payment", FUTURE, NOW)).toBe(false);
    expect(isDraftExpired("draft", "", NOW)).toBe(false);
    expect(isDraftExpired("awaiting_payment", "   ", NOW)).toBe(false);
  });

  it("mengembalikan true bila status draft atau awaiting_payment melewati atau tepat pada draftExpiresAt", () => {
    expect(isDraftExpired("draft", PAST, NOW)).toBe(true);
    expect(isDraftExpired("awaiting_payment", PAST, NOW)).toBe(true);
    expect(isDraftExpired("draft", EXACT_NOW, NOW)).toBe(true);
    expect(isDraftExpired("awaiting_payment", EXACT_NOW, NOW)).toBe(true);
  });

  it("bersifat fail-closed (true) bila draftExpiresAt tidak kosong tetapi tidak valid (NaN) pada draft/awaiting_payment", () => {
    expect(isDraftExpired("draft", "bukan-tanggal", NOW)).toBe(true);
    expect(isDraftExpired("awaiting_payment", "invalid-date", NOW)).toBe(true);
  });

  it("tidak menandai status selain draft dan awaiting_payment sebagai draft expired", () => {
    for (const status of ["rejected", "in_review", "active", "expired", "deleted"]) {
      expect(isDraftExpired(status, PAST, NOW)).toBe(false);
      expect(isDraftExpired(status, "bukan-tanggal", NOW)).toBe(false);
    }
  });
});
