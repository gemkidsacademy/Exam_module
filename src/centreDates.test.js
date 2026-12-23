import {
  centreDateOnly,
  formatCentreDate,
  formatCentreDateTime,
} from "./centreDates";

const DAY = { day: "numeric", month: "short", year: "numeric" };

// The test script sets no timezone, so run this file with, for example,
// TZ=America/Chicago to see the case that used to show the day before.
test("a plain date stays on that day in every timezone", () => {
  expect(formatCentreDate("2026-12-19", "en-AU", DAY)).toBe("19 Dec 2026");
  expect(formatCentreDateTime("2026-12-19")).toBe("19 Dec 2026");
});

test("a time shows the clock at the centre, not the viewer's", () => {
  const value = "2026-12-19T10:30:00+11:00";
  expect(centreDateOnly(value)).toBe("2026-12-19");
  expect(formatCentreDate(value, "en-AU", DAY)).toBe("19 Dec 2026");
  expect(formatCentreDateTime(value)).toMatch(/19 Dec 2026.*10:30\s?am/i);
});

test("missing or broken values give an empty string", () => {
  for (const value of [null, undefined, "", "soon"]) {
    expect(formatCentreDate(value)).toBe("");
    expect(formatCentreDateTime(value)).toBe("");
  }
});
