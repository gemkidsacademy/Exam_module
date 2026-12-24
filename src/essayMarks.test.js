import {
  essayCategories, essayMark, essayPercent, hasOfficialCriteria,
} from "./essayMarks";

const official = {
  text_type: "narrative",
  max_score: 47,
  categories: { audience: { label: "Audience", score: 5, max_score: 6, improvements: ["x"] } },
};
const earlier = { categories: { ideas_content: { score: 4, strengths: ["y"] } } };

test("a NAPLAN essay is out of its own maximum, any other out of 25", () => {
  expect(essayMark(30, official)).toBe("30 / 47");
  expect(essayPercent(30, official)).toBe(64);
  expect(essayMark(20, earlier)).toBe("20 / 25");
  expect(essayPercent(20, undefined)).toBe(80);
});

test("categories keep the names and marks they were marked with", () => {
  expect(hasOfficialCriteria(official)).toBe(true);
  expect(hasOfficialCriteria(earlier)).toBe(false);
  expect(essayCategories(official)).toEqual([
    { key: "audience", label: "Audience", mark: "5 / 6", strengths: [], improvements: ["x"] },
  ]);
  expect(essayCategories(earlier)[0]).toMatchObject({ label: "Ideas & Content", mark: "4 / 5" });
  expect(essayCategories(null)).toEqual([]);
});
