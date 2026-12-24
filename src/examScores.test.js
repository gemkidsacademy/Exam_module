import { accuracyPercent, scorePercent, weakestFirst } from "./examScores";

const overall = { total_questions: 5, attempted: 3, correct: 2 };

test("score is out of all questions, accuracy is out of those attempted", () => {
  expect(scorePercent(overall)).toBe(40);
  expect(accuracyPercent(overall)).toBe(66.67);
});

test("topics count their questions as total", () => {
  expect(scorePercent({ total: 4, attempted: 1, correct: 1 })).toBe(25);
});

test("nothing answered is zero, not an error", () => {
  expect(scorePercent({ total_questions: 5, attempted: 0, correct: 0 })).toBe(0);
  expect(accuracyPercent({ total_questions: 5, attempted: 0, correct: 0 })).toBe(0);
  expect(accuracyPercent(undefined)).toBe(0);
});

test("improvement areas run from the lowest score, whatever the server called it", () => {
  const areas = [{ topic: "A", accuracy_percent: 100 }, { topic: "B", accuracy_percent: 50 }];
  const topics = [
    { topic: "A", total: 10, attempted: 1, correct: 1 },
    { topic: "B", total: 10, attempted: 10, correct: 5 },
  ];
  expect(weakestFirst(areas, topics).map((t) => [t.topic, t.score])).toEqual([["A", 10], ["B", 50]]);
});
