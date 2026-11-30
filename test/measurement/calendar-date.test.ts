import { describe, expect, it } from "vitest";
import { CalendarDate, YearMonth } from "../../src/measurement/index.js";
import { ValidationErrorReason } from "../../src/validation/validation-error-reason.js";

describe("CalendarDate", () => {
  it.each([
    [null, false, ValidationErrorReason.InputIsEmpty],
    ["", false, ValidationErrorReason.InputIsEmpty],
    ["12/05/2024", false, ValidationErrorReason.InvalidFormat],
    ["2024-05", false, ValidationErrorReason.InvalidFormat],
    ["2023-02-29", false, ValidationErrorReason.InvalidDate],
    ["20241301", false, ValidationErrorReason.InvalidDate],
    ["2024-05-12", true, null],
  ])("validates %j", (input, valid, reason) => {
    const result = CalendarDate.validate(input);
    expect(result.isValid).toBe(valid);
    expect(result.isValid).toBe(CalendarDate.isValid(input));
    expect(result.issues[0]?.reason ?? null).toBe(reason);
    for (const issue of result.issues) {
      expect(issue.englishDescription.length).toBeGreaterThan(0);
      expect(issue.localizedDescription.length).toBeGreaterThan(0);
    }
  });

  it("converts to and from dates", () => {
    const date = CalendarDate.parse("2024/5/1");
    expect(date.toDate().toISOString()).toBe("2024-05-01T00:00:00.000Z");
    expect(date.toYearMonth().equals(YearMonth.parse("2024-05"))).toBe(true);
    expect(String(CalendarDate.fromDate(new Date(2024, 4, 12, 15, 30)))).toBe("2024-05-12");
    expect(() => CalendarDate.fromDate(new Date(999, 0, 1))).toThrow(RangeError);
  });

  it("compares by date", () => {
    const a = CalendarDate.parse("20240512");
    expect(a.equals(CalendarDate.parse("2024-05-12"))).toBe(true);
    expect(a.equals(null)).toBe(false);
    expect(a.compareTo(CalendarDate.parse("2024-05-13"))).toBe(-1);
    expect(a.compareTo(CalendarDate.parse("2023-12-31"))).toBe(1);
    expect(a.compareTo(CalendarDate.parse("2024-05-12"))).toBe(0);
    expect(a.compareTo(null)).toBe(1);
    expect(() => CalendarDate.parse("2024-02-30")).toThrow();
  });
});
