import { describe, expect, it } from "vitest";
import { REPORT_REASONS } from "../apps-script/src/core/report-handler";
import { REPORT_REASON_OPTIONS } from "@/components/gift/ReportDialog";

describe("REPORT_REASON_OPTIONS", () => {
  it("cocok 1:1 dengan daftar alasan backend REPORT_REASONS", () => {
    const optionValues = REPORT_REASON_OPTIONS.map((option) => option.value);

    expect(optionValues).toEqual([...REPORT_REASONS]);
    expect(new Set(optionValues).size).toBe(REPORT_REASONS.length);
  });

  it("memiliki label Bahasa Indonesia yang jelas dan tidak kosong untuk tiap alasan", () => {
    for (const option of REPORT_REASON_OPTIONS) {
      expect(typeof option.label).toBe("string");
      expect(option.label.trim().length).toBeGreaterThanOrEqual(5);
    }
  });
});
