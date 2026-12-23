import {
  isWaitingForMarks,
  submitWriting,
  writingScores,
} from "./writingSubmission";

const reply = (status, data = {}) => ({
  ok: status < 400,
  status,
  json: async () => data,
});

afterEach(() => {
  delete global.fetch;
});

test.each([
  [reply(200, { writing_score: 20 }), "marked"],
  [reply(200, { marking_pending: true }), "pending"],
  [reply(404), "marked"],
  [reply(500), "failed"],
])("submission result %#", async (response, expected) => {
  global.fetch = jest.fn().mockResolvedValue(response);
  expect(await submitWriting("/submit", { answer_text: "x" })).toBe(expected);
});

test("a dropped connection is a failed submission", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  global.fetch = jest.fn().mockRejectedValue(new TypeError("offline"));
  expect(await submitWriting("/submit", {})).toBe("failed");
});

test("only the server's own message means waiting for marks", async () => {
  const detail = "Writing is saved but has not been marked yet";
  expect(await isWaitingForMarks(reply(404, { detail }))).toBe(true);
  expect(await isWaitingForMarks(reply(404, { detail: "Not found" }))).toBe(false);
  expect(await isWaitingForMarks(reply(200))).toBe(false);
});

test("writing is shown as a mark out of 25 and as a percentage", () => {
  expect(writingScores({ percent: 20 })).toEqual({ percent: 80, mark: 20 });
  expect(writingScores({ score_percent: 80 })).toEqual({ percent: 80, mark: 20 });
  expect(writingScores()).toEqual({ percent: 0, mark: 0 });
});
