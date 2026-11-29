export type OrderStatus =
  | "draft"
  | "awaiting_payment"
  | "in_review"
  | "active"
  | "expired"
  | "rejected"
  | "deleted";

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "draft",
  "awaiting_payment",
  "in_review",
  "active",
  "expired",
  "rejected",
  "deleted",
] as const;

const ORDER_STATUS_SET = new Set<string>(ORDER_STATUSES);
const EDITABLE_ORDER_STATUS_SET = new Set<string>([
  "draft",
  "awaiting_payment",
  "rejected",
]);

const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  draft: ["awaiting_payment", "deleted"],
  awaiting_payment: ["in_review", "deleted"],
  in_review: ["active", "rejected", "deleted"],
  rejected: ["awaiting_payment", "deleted"],
  active: ["expired", "deleted"],
  expired: ["active", "deleted"],
  deleted: [],
};

export function isOrderStatus(v: unknown): v is OrderStatus {
  return typeof v === "string" && ORDER_STATUS_SET.has(v);
}

export function getAllowedTransitions(from: OrderStatus): readonly OrderStatus[] {
  if (!isOrderStatus(from)) {
    return [];
  }
  return ALLOWED_TRANSITIONS[from];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (!isOrderStatus(from) || !isOrderStatus(to)) {
    return false;
  }
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export type GiftAccessDecision =
  | { allowed: true }
  | {
      allowed: false;
      code: "NOT_FOUND" | "EXPIRED" | "SUSPENDED";
      message: string;
    };

export function evaluateGiftAccess(input: {
  orderStatus: string;
  isSuspended: boolean;
  expiresAt: string;
  nowMs?: number;
}): GiftAccessDecision {
  if (input.orderStatus !== "active" && input.orderStatus !== "expired") {
    return {
      allowed: false,
      code: "NOT_FOUND",
      message: "Gift tidak ditemukan atau belum aktif.",
    };
  }

  if (input.isSuspended) {
    return {
      allowed: false,
      code: "SUSPENDED",
      message: "Gift ini sedang ditangguhkan sementara oleh admin.",
    };
  }

  if (input.orderStatus === "expired") {
    return {
      allowed: false,
      code: "EXPIRED",
      message: "Masa aktif gift ini telah berakhir.",
    };
  }

  const trimmedExpiresAt = input.expiresAt.trim();
  if (trimmedExpiresAt.length > 0) {
    const expiresMs = Date.parse(trimmedExpiresAt);
    const nowMs = input.nowMs ?? Date.now();
    if (Number.isNaN(expiresMs) || expiresMs <= nowMs) {
      return {
        allowed: false,
        code: "EXPIRED",
        message: "Masa aktif gift ini telah berakhir.",
      };
    }
  }

  return { allowed: true };
}

/**
 * Mengembalikan true hanya untuk status order yang masih boleh diubah pembeli.
 */
export function isEditableOrderStatus(status: string): boolean {
  return typeof status === "string" && EDITABLE_ORDER_STATUS_SET.has(status);
}

/**
 * Memeriksa apakah draf / order menunggu bayar telah melewati batas kedaluwarsa.
 * Bersifat fail-closed bila draftExpiresAt terisi tetapi gagal di-parse sebagai tanggal.
 */
export function isDraftExpired(
  status: string,
  draftExpiresAt: string,
  nowMs = Date.now(),
): boolean {
  if (status !== "draft" && status !== "awaiting_payment") {
    return false;
  }
  const trimmed = typeof draftExpiresAt === "string" ? draftExpiresAt.trim() : "";
  if (trimmed.length === 0) {
    return false;
  }
  const expiresMs = Date.parse(trimmed);
  return Number.isNaN(expiresMs) || expiresMs <= nowMs;
}
