import {
  essayCategories, essayMark, essayPercent, hasOwnCriteria, isNaplanEssay,
} from "./essayMarks";

const official = {
  text_type: "narrative",
  max_score: 47,
  categories: { audience: { label: "Audience", score: 5, max_score: 6, improvements: ["x"] } },
};
const selective = {
  max_score: 25,
  categories: { set_a: { label: "Content", score: 12, max_score: 15 } },
};
const earlier = { categories: { ideas_content: { score: 4, strengths: ["y"] } } };

test("a NAPLAN essay is out of its own maximum, any other out of 25", () => {
  expect(essayMark(30, official)).toBe("30 / 47");
  expect(essayPercent(30, official)).toBe(64);
  expect(essayMark(20, earlier)).toBe("20 / 25");
  expect(essayPercent(20, undefined)).toBe(80);
});

test("categories keep the names and marks they were marked with", () => {
  expect([hasOwnCriteria(official), isNaplanEssay(official)]).toEqual([true, true]);
  expect([hasOwnCriteria(selective), isNaplanEssay(selective)]).toEqual([true, false]);
  expect([hasOwnCriteria(earlier), isNaplanEssay(earlier)]).toEqual([false, false]);
  expect(essayCategories(selective)[0]).toMatchObject({ label: "Content", mark: "12 / 15" });
  expect(essayCategories(official)).toEqual([
    { key: "audience", label: "Audience", mark: "5 / 6", strengths: [], improvements: ["x"] },
  ]);
  expect(essayCategories(earlier)[0]).toMatchObject({ label: "Ideas & Content", mark: "4 / 5" });
  expect(essayCategories(null)).toEqual([]);
});
