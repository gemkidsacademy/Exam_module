import {
  EXPLANATION_FAILED,
  fetchExplanation,
  naplanReadingRequest,
  needsExplanation,
} from "./examExplanations";

const request = { program: "oc", subject: "Reading", question: { question_text: "Q" } };

beforeEach(() => {
  sessionStorage.setItem("student_id", "s1");
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

test("the question is sent with the exam it belongs to", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ explanation: "Because." }),
  });
  expect(await fetchExplanation("http://api", request)).toBe("Because.");
  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe("http://api/api/ai/explain-question");
  expect(JSON.parse(options.body)).toEqual({ ...request, student_id: "s1", passage: null });
});

test("a failure gives a message and can be tried again", async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 502 });
  const text = await fetchExplanation("", request);
  expect(text).toBe(EXPLANATION_FAILED);
  expect(needsExplanation(text)).toBe(true);
  expect(needsExplanation(undefined)).toBe(true);
  expect(needsExplanation("Because.")).toBe(false);

  global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
  expect(await fetchExplanation("", request)).toBe(EXPLANATION_FAILED);
});

test("a NAPLAN Reading question is sent with its passage", () => {
  const reading = { type: "reading", extracts: [] };
  const words = { type: "word_select", text: "The skin is wet." };
  const sent = naplanReadingRequest({
    question_type: 7,
    exam_bundle: { question_blocks: [reading, words] },
  });
  expect(sent.passage).toBe(reading);
  expect(sent.question.question_blocks).toEqual([words]);
});
