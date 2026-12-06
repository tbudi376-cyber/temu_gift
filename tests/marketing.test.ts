import { describe, expect, it } from "vitest";
import {
  buildAdminSupportWhatsappUrl,
  formatActiveDurationLabel,
  LANDING_FAQS,
  LANDING_STEPS,
  PACKAGE_BENEFITS,
} from "@/lib/marketing";

describe("marketing helpers", () => {
  it("buildAdminSupportWhatsappUrl menormalkan nomor Indonesia dan menyusun URL wa.me", () => {
    const url = buildAdminSupportWhatsappUrl("081234567890");
    expect(url).not.toBeNull();
    expect(url).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=.+/);

    const custom = buildAdminSupportWhatsappUrl(
      "+62 812-3456-7890",
      "Halo Admin, mau tanya Paket Gift",
    );
    expect(custom).toBe(
      "https://wa.me/6281234567890?text=Halo%20Admin%2C%20mau%20tanya%20Paket%20Gift",
    );
  });

  it("buildAdminSupportWhatsappUrl mengembalikan null untuk nomor tidak valid", () => {
    expect(buildAdminSupportWhatsappUrl("")).toBeNull();
    expect(buildAdminSupportWhatsappUrl("   ")).toBeNull();
    expect(buildAdminSupportWhatsappUrl("abc")).toBeNull();
    expect(buildAdminSupportWhatsappUrl("+14155552671")).toBeNull();
  });

  it("formatActiveDurationLabel memformat 365 hari menjadi 1 tahun dan selain itu dalam hari", () => {
    expect(formatActiveDurationLabel(365)).toBe("1 tahun (365 hari)");
    expect(formatActiveDurationLabel(180)).toBe("180 hari");
    expect(formatActiveDurationLabel(0)).toBe("1 tahun (365 hari)");
    expect(formatActiveDurationLabel(-10)).toBe("1 tahun (365 hari)");
    expect(formatActiveDurationLabel(Number.NaN)).toBe("1 tahun (365 hari)");
  });

  it("menyediakan 3 langkah cara kerja, manfaat satu paket, dan minimal 5 FAQ Bahasa Indonesia", () => {
    expect(LANDING_STEPS).toHaveLength(3);
    for (const step of LANDING_STEPS) {
      expect(step.number.trim().length).toBeGreaterThan(0);
      expect(step.title.trim().length).toBeGreaterThan(0);
      expect(step.description.trim().length).toBeGreaterThan(0);
    }

    expect(PACKAGE_BENEFITS.length).toBeGreaterThanOrEqual(5);
    const joinedBenefits = PACKAGE_BENEFITS.join(" ").toLowerCase();
    expect(joinedBenefits).toContain("1 tahun");
    expect(joinedBenefits).toContain("12 foto");
    expect(joinedBenefits).toContain("musik");
    expect(joinedBenefits).toContain("password");
    expect(joinedBenefits).toContain("custom slug");
    expect(joinedBenefits).toContain("penghitung dibuka");

    expect(LANDING_FAQS.length).toBeGreaterThanOrEqual(5);
    for (const faq of LANDING_FAQS) {
      expect(faq.question.trim().length).toBeGreaterThan(0);
      expect(faq.answer.trim().length).toBeGreaterThan(0);
    }
  });
});
