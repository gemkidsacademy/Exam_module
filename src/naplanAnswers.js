// Rules shared by the NAPLAN Numeracy, Language Conventions and Reading pages
// for what a student can enter. The marking itself is done on the server
// (naplan_marking.py).

const DEFAULT_SELECTIONS = 2;

// How many options can be ticked. The server says how many the question needs.
export function selectionLimit(question) {
  const count = Number(question?.select_count) || 0;
  return Math.max(DEFAULT_SELECTIONS, count);
}

// Typed words: letters, spaces, hyphens and apostrophes (don't, well-known).
// Phones type a curly apostrophe, which is saved as a straight one.
export function cleanTypedWords(text) {
  return String(text ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2010\u2011\u2013]/g, "-")
    .replace(/[^\p{L}' -]/gu, "")
    .replace(/ {2,}/g, " ")
    .replace(/^ /, "")
    .toLowerCase();
}

// Numbers, including -4, 3.5, 1/2, 1 1/2, 1,000 and 3:45. Returns null when
// the text has anything else in it, so that the page ignores the keystroke.
export function cleanTypedNumber(text) {
  const value = String(text ?? "").replace(/[\u2212\u2013]/g, "-");
  return /^-?[0-9./:, ]*$/.test(value) ? value : null;
}

// ----- Sentences with one or more gaps -----

export const GAP = "[BLANK]";

export function splitAtGaps(content) {
  return String(content ?? "").split(GAP);
}

export function countGaps(content) {
  return splitAtGaps(content).length - 1;
}

// The answer for each gap. A sentence with one gap is saved as plain text, one
// with more as a list in the order of the gaps.
export function gapAnswers(answer, gaps) {
  const list = Array.isArray(answer) ? answer : [answer];
  return Array.from({ length: Math.max(gaps, 1) }, (_, i) => list[i] ?? "");
}

export function withGapAnswer(answer, gaps, index, word) {
  if (gaps <= 1) return word;
  const next = gapAnswers(answer, gaps);
  next[index] = word;
  return next;
}

export function isAnswerBlank(answer) {
  if (Array.isArray(answer)) return answer.every(isAnswerBlank);
  return answer === null || answer === undefined || String(answer).trim() === "";
}

const plain = (value) =>
  String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

export function sameAnswer(a, b) {
  const left = Array.isArray(a) ? a : [a];
  const right = Array.isArray(b) ? b : [b];
  return (
    !isAnswerBlank(a) &&
    left.length === right.length &&
    left.every((value, i) => plain(value) === plain(right[i]))
  );
}

// ----- Putting things in order -----

// The item in each box, with null for a box that is still empty, so that an
// answer stays in the box it was put in.
export function orderedSlots(slots, count) {
  return Array.from({ length: count }, (_, i) => slots[`slot-${i + 1}`] ?? null);
}

// ----- "Which extract says this?" questions -----

// Only the extracts the question really has: { A: "Extract A", B: "Extract B" }
export function extractOptions(extractBlock) {
  return Object.fromEntries(
    Object.keys(extractBlock?.extracts || {}).map((key) => [key, `Extract ${key}`])
  );
}

// The review page shows each match as its own question, "<question id>_<n>".
export function splitExtractAnswers(questions, savedAnswers) {
  const extractIds = new Set(
    questions
      .filter((q) => q.question_type === 8)
      .map((q) => String(q.question_id))
  );
  const result = {};

  Object.entries(savedAnswers || {}).forEach(([qid, saved]) => {
    if (!extractIds.has(String(qid))) {
      result[qid] = saved;
      return;
    }
    if (!Array.isArray(saved?.answer)) return;
    saved.answer.forEach((answer, i) => {
      result[`${qid}_${i}`] = {
        answer,
        is_correct: Array.isArray(saved.is_correct)
          ? saved.is_correct[i] === true
          : false,
      };
    });
  });

  return result;
}

// ----- Showing answers in a review -----

const readable = (id) => {
  const words = String(id ?? "").replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const isPicture = (value) =>
  typeof value !== "string" ||
  /^https?:/.test(value) ||
  /\.(png|jpe?g|gif|webp)$/i.test(value);

function nameItem(blocks, id) {
  const item = blocks
    .flatMap((b) => [
      ...(b.items || []),
      ...(b.left_items || []),
      ...(b.right_items || []),
    ])
    .find((i) => i.id === id);
  return item?.text || readable(id);
}

// "Mass: Kilograms", "Square, Star" or "8 February" in place of what is saved.
export function describeAnswer(question, answer, emptyText = "No answer") {
  if (isAnswerBlank(answer)) return emptyText;

  const blocks = question?.question_blocks || [];
  const type = question?.question_type;

  if (type === 8) {
    const pairs = Array.isArray(answer) ? answer : [];
    return (
      pairs
        .filter((p) => p?.left && p?.right)
        .map((p) => `${nameItem(blocks, p.left)}: ${nameItem(blocks, p.right)}`)
        .join(", ") || emptyText
    );
  }

  if (type === 9 && Array.isArray(answer)) {
    return answer
      .map((id) => (isAnswerBlank(id) ? "(empty)" : nameItem(blocks, id)))
      .join(", ");
  }

  if (type === 10) {
    const month = blocks.find((b) => b.type === "calendar")?.month;
    return month ? `${answer} ${month}` : String(answer);
  }

  const pictureChoices =
    blocks.find((b) => b.type === "image-multi-select")?.options || [];

  const choice = (value) => {
    const label = pictureChoices.find((o) => o.id === value)?.label;
    const words = label || question?.options?.[value];
    return words && !isPicture(words) ? `${value}. ${words}` : String(value);
  };

  return Array.isArray(answer)
    ? answer.map(choice).join(", ")
    : choice(typeof answer === "object" ? answer.value : answer);
}
