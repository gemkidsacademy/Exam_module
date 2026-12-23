import {
  cleanTypedNumber,
  cleanTypedWords,
  countGaps,
  describeAnswer,
  extractOptions,
  gapAnswers,
  isAnswerBlank,
  orderedSlots,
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

test("a review shows answers in words", () => {
  const matching = {
    question_type: 8,
    question_blocks: [
      {
        type: "matching",
        left_items: [{ id: "mass", text: "Mass" }],
        right_items: [{ id: "kg", text: "Kilograms" }],
      },
    ],
  };
  expect(describeAnswer(matching, [{ left: "mass", right: "kg" }])).toBe("Mass: Kilograms");
  expect(describeAnswer(matching, [])).toBe("No answer");

  const ordering = {
    question_type: 9,
    question_blocks: [{ type: "ordering", items: [{ id: "big_bus", image: "x.png" }] }],
  };
  expect(describeAnswer(ordering, ["ant", "big_bus"])).toBe("Ant, Big bus");
  expect(describeAnswer(ordering, [null, "ant"])).toBe("(empty), Ant");
  expect(describeAnswer(ordering, [null, null])).toBe("No answer");

  const calendar = { question_type: 10, question_blocks: [{ type: "calendar", month: "May" }] };
  expect(describeAnswer(calendar, "8")).toBe("8 May");

  const choices = { question_type: 2, options: { A: "dog", B: "https://x/b.png" } };
  expect(describeAnswer(choices, ["A", "B"])).toBe("A. dog, B");
  expect(describeAnswer({ question_type: 3 }, "3.5")).toBe("3.5");
  expect(describeAnswer({ question_type: 3 }, null, "No correct answer")).toBe("No correct answer");
});

test("an ordering answer stays in the box it was put in", () => {
  expect(orderedSlots({ "slot-3": "bus" }, 3)).toEqual([null, null, "bus"]);
  expect(orderedSlots({ "slot-2": "b", "slot-1": "a" }, 2)).toEqual(["a", "b"]);
});
