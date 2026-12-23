import {
  cleanTypedNumber,
  cleanTypedWords,
  countGaps,
  extractOptions,
  gapAnswers,
  isAnswerBlank,
  sameAnswer,
  selectionLimit,
  splitExtractAnswers,
  withGapAnswer,
} from "./naplanAnswers";

test("a choose-three question lets the student tick three", () => {
  expect(selectionLimit({ select_count: 3 })).toBe(3);
  expect(selectionLimit({ select_count: 2 })).toBe(2);
  // the server did not say, as before
  expect(selectionLimit({})).toBe(2);
  expect(selectionLimit(undefined)).toBe(2);
});

test("spelling answers keep apostrophes, hyphens and spaces", () => {
  expect(cleanTypedWords("Don't")).toBe("don't");
  expect(cleanTypedWords("don\u2019t")).toBe("don't");
  expect(cleanTypedWords("well-known")).toBe("well-known");
  expect(cleanTypedWords(" ice  cream")).toBe("ice cream");
  expect(cleanTypedWords("abc123!?")).toBe("abc");
});

test("number answers can be negative, decimal, a fraction, with commas or a time", () => {
  ["-4", "3.5", "1/2", "1 1/2", "1,000", "3:45", ""].forEach((value) =>
    expect(cleanTypedNumber(value)).toBe(value)
  );
  expect(cleanTypedNumber("\u22124")).toBe("-4");
  expect(cleanTypedNumber("4a")).toBeNull();
  expect(cleanTypedNumber("4-5")).toBeNull();
});

test("each gap in a sentence keeps its own answer", () => {
  const gaps = countGaps("Frogs [BLANK] and [BLANK].");
  expect(gaps).toBe(2);

  const second = withGapAnswer(undefined, gaps, 1, "swim");
  expect(second).toEqual(["", "swim"]);
  expect(withGapAnswer(second, gaps, 0, "leap")).toEqual(["leap", "swim"]);
  expect(gapAnswers(["leap"], gaps)).toEqual(["leap", ""]);
});

test("a sentence with one gap is still saved as plain text", () => {
  expect(withGapAnswer("", 1, 0, "leap")).toBe("leap");
  expect(gapAnswers("leap", 1)).toEqual(["leap"]);
});

test("blank and matching answers", () => {
  expect(isAnswerBlank(["", ""])).toBe(true);
  expect(isAnswerBlank(["", "swim"])).toBe(false);
  expect(sameAnswer(["leap", "swim"], ["leap", "swim"])).toBe(true);
  expect(sameAnswer(["swim", "leap"], ["leap", "swim"])).toBe(false);
  expect(sameAnswer("Leap ", "leap")).toBe(true);
  expect(sameAnswer("", "")).toBe(false);
});

test("only the extracts in the question are offered", () => {
  expect(extractOptions({ extracts: { A: "Text a", B: "Text b" } })).toEqual({
    A: "Extract A",
    B: "Extract B",
  });
});

test("the review finds the answer to each match of an extract question", () => {
  const questions = [
    { question_id: "q-1", question_type: 5 },
    { question_id: "q-8", question_type: 8 },
  ];
  const trueFalse = { answer: ["True", "False"], is_correct: true };

  expect(
    splitExtractAnswers(questions, {
      "q-1": trueFalse,
      "q-8": { answer: ["A", null], is_correct: [true, false] },
    })
  ).toEqual({
    "q-1": trueFalse,
    "q-8_0": { answer: "A", is_correct: true },
    "q-8_1": { answer: null, is_correct: false },
  });

  expect(splitExtractAnswers(questions, { "q-8": { answer: null } })).toEqual({});
});
